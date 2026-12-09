import { ConflictError, ValidationError } from '../../domain/shared/errors.js'
import {
  CANALES,
  ESTADO_ANULADO,
  ESTADOS_CON_PAGO_MINIMO,
  METODOS_PAGO,
  motivoSinPagoMinimo,
  prepararLineas,
  tienePagoMinimo,
  validarEntrega,
} from '../../domain/ventas/Venta.js'
import { esEstadoFinal } from '../../domain/produccion/Orden.js'
import { crearComunVentas } from '../ventas/comunVentas.js'

// Casos de uso de Pedidos: ventas con canal "encargo" (mismo repositorio que Ventas, ver casosVentas.js).
// - Exigen un cliente identificado (no el genérico) y una fecha de entrega futura.
// - No descuentan stock al crearse: se fabrican por encargo. Al pasar a "completado" (entrega) se revisa
//   y se descuenta; si falta, no se completa. Anular un pedido completado devuelve el stock.
// - Para pasar a "en proceso" o "completado", o generar su orden, hace falta el primer comprobante.
// - La orden de producción se genera con los productos que se fabrican (los demás se informan como omitidos).
//   Anular el pedido cancela su orden abierta y devuelve los insumos, en la misma transacción.
export function crearCasosPedidos({
  ventaRepository: repo, productoRepository, clienteRepository, usuarioRepository, almacenArchivos,
  produccion, reloj = () => new Date(),
}) {
  const comun = crearComunVentas({
    repo, productoRepository, usuarioRepository, almacenArchivos, reloj,
    nombre: 'pedido', canales: [CANALES.ENCARGO], permisoAnular: ['Pedidos', 'Cambiar estado'],
  })

  // Órdenes del pedido que siguen abiertas (ni completadas ni canceladas)
  const ordenesAbiertas = async (idPedido) =>
    (await produccion.listar()).filter((o) => o.idPedido === idPedido && !esEstadoFinal(o.estado))

  // La orden activa (no cancelada) del pedido, o null
  // Órdenes del pedido que no se cancelaron, de la más reciente a la más antigua (puede haber órdenes
  // adicionales por lo que faltó producir). La que se muestra en el pedido es la más reciente.
  const ordenesDe = async (idPedido) =>
    (await produccion.listar()).filter((o) => o.idPedido === idPedido && o.estado !== 'cancelado')
  const ordenActiva = async (idPedido) => (await ordenesDe(idPedido))[0] ?? null

  const conOrden = async (pedido) => ({ ...pedido, idOrden: (await ordenActiva(pedido.id))?.id ?? null })

  return {
    async listar() {
      const ordenes = (await produccion.listar()).filter((o) => o.idPedido && o.estado !== 'cancelado')
      const ordenDe = new Map()
      for (const o of ordenes) if (!ordenDe.has(o.idPedido)) ordenDe.set(o.idPedido, o.id) // la más reciente
      return (await comun.listar()).map((p) => ({ ...p, idOrden: ordenDe.get(p.id) ?? null }))
    },
    obtener: async (id) => conOrden(await comun.detalle(id)),
    // Los pedidos se fabrican por encargo: el catálogo trae el stock solo como referencia
    catalogo: comun.catalogo,
    subirComprobante: async (...args) => conOrden(await comun.subirComprobante(...args)),

    async crear({ idCliente, metodo, pagoUnico, fechaEntrega, items }, usuario) {
      if (!METODOS_PAGO.includes(metodo)) throw new ValidationError(`Método de pago no válido. Permitidos: ${METODOS_PAGO.join(', ')}.`)
      const ahora = reloj()
      const entrega = validarEntrega(fechaEntrega, ahora)
      const lineas = prepararLineas(items)
      const cliente = await clienteRepository.buscarPorId(idCliente)
      if (!cliente) throw new ValidationError(`El cliente ${idCliente} no existe.`)
      if (cliente.generico) throw new ValidationError('Un pedido necesita un cliente identificado.')

      const id = await repo.crear({
        fecha: ahora, canal: CANALES.ENCARGO, metodo, pagoUnico: Boolean(pagoUnico), fechaEntrega: entrega,
        descontarStock: false, idCliente: cliente.id, empleado: comun.empleadoDe(usuario), idUsuario: comun.idUsuario(usuario),
        lineas: await comun.conPrecios(lineas),
      })
      return conOrden(await comun.detalle(id))
    },

    async cambiarEstado(id, { estado, password, motivo = null }, usuario) {
      const pedido = await comun.obtenerExistente(id)
      comun.exigirTransicion(pedido, estado)
      if (ESTADOS_CON_PAGO_MINIMO.includes(estado) && !tienePagoMinimo(pedido)) {
        throw new ConflictError(motivoSinPagoMinimo(pedido))
      }
      let cancelarOrdenes = []
      if (estado === ESTADO_ANULADO) {
        await comun.autorizarAnulacion(usuario, password)
        cancelarOrdenes = (await ordenesAbiertas(pedido.id)).map((o) => o.id)
      }
      const stock = estado === 'completado' ? 'descontar'
        : estado === ESTADO_ANULADO && pedido.estado === 'completado' ? 'devolver' : null

      await repo.cambiarEstado(pedido.id, {
        estadoActual: pedido.estado, estado, motivo: motivo?.trim() || null, idUsuario: comun.idUsuario(usuario),
        ahora: reloj(), stock, cancelarOrdenes,
      })
      return conOrden(await comun.detalle(pedido.id))
    },

    // Orden de producción con lo que falta fabricar del pedido (todo, si aún no tiene órdenes completadas)
    async generarOrden(id, usuario = null) {
      const pedido = await comun.obtenerExistente(id)
      if (pedido.estado === ESTADO_ANULADO || pedido.estado === 'completado') {
        throw new ConflictError(`El pedido ${pedido.id} está ${pedido.estado}.`)
      }
      if (!tienePagoMinimo(pedido)) throw new ConflictError(motivoSinPagoMinimo(pedido))
      const ordenes = await ordenesDe(pedido.id)
      const abierta = ordenes.find((o) => o.estado !== 'completado')
      if (abierta) throw new ConflictError(`El pedido ${pedido.id} ya tiene la orden ${abierta.id}.`)

      // Lo que ya se produjo en órdenes completadas de este pedido se descuenta (solo se fabrica lo que falta)
      const producido = new Map()
      for (const o of ordenes) {
        for (const i of o.items) producido.set(i.idProducto, (producido.get(i.idProducto) ?? 0) + (i.cantidadProducida ?? 0))
      }
      const incluidos = []
      const omitidos = []
      for (const item of pedido.items) {
        const p = await productoRepository.buscarPorId(item.idProducto)
        const falta = item.cantidad - (producido.get(item.idProducto) ?? 0)
        if (!(p?.requiereProduccion && p.receta.length > 0)) {
          omitidos.push({ idProducto: item.idProducto, nombre: item.nombre, motivo: 'No se produce en la panadería.' })
        } else if (falta > 0) {
          incluidos.push({ idProducto: item.idProducto, cantidad: falta })
        }
      }
      if (incluidos.length === 0 && ordenes.length > 0) {
        throw new ConflictError(`Ya se produjo todo lo del pedido ${pedido.id}.`)
      }
      if (incluidos.length === 0) throw new ValidationError('Ningún producto del pedido se produce en la panadería.')

      const orden = await produccion.crear({ items: incluidos }, { idPedido: pedido.id }, usuario)
      return { orden, omitidos, pedido: await conOrden(await comun.detalle(pedido.id)) }
    },
  }
}
