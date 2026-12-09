import { ValidationError } from '../../domain/shared/errors.js'
import { CANALES, ESTADO_ANULADO, ESTADOS_VENTA_DIRECTA, METODOS_PAGO, prepararLineas } from '../../domain/ventas/Venta.js'
import { crearComunVentas } from './comunVentas.js'

// Casos de uso de Ventas (panel: presenciales y las de la página). El repositorio (memoria o Postgres) cumple:
//   listar({ canales }) · buscarPorId(id)
//   crear(datos) → con descontarStock revisa el stock y lo descuenta en la misma transacción
//   cambiarEstado(id, { estadoActual, estado, motivo, idUsuario, ahora, stock, cancelarOrdenes })
//   guardarComprobante(id, { slot, ruta, fecha, nuevoEstado, idUsuario, ahora }) → ruta anterior (o null)
// Cada venta trae { id, fecha, canal, estado, metodo, pagoUnico, fechaEntrega, cliente: { id, nombre, tipoDocumento,
// numeroDocumento, generico }, items: [{ idProducto, nombre, cantidad, precioUnitario }],
// comprobantes: [{ slot, fecha, ruta }], historial: [{ estado, fecha, motivo }] }.
// Aquí se suman total y unidades, y la ruta de cada comprobante se cambia por un enlace que vence.
export function crearCasosVentas({
  ventaRepository: repo, productoRepository, clienteRepository, usuarioRepository, almacenArchivos, reloj = () => new Date(),
}) {
  const comun = crearComunVentas({
    repo, productoRepository, usuarioRepository, almacenArchivos, reloj,
    nombre: 'venta', canales: [CANALES.PRESENCIAL, CANALES.PAGINA], permisoAnular: ['Ventas', 'Anular venta'],
    estados: ESTADOS_VENTA_DIRECTA, // pendiente, completado, anulado
  })

  return {
    listar: comun.listar,
    obtener: comun.detalle,
    catalogo: comun.catalogo,
    subirComprobante: comun.subirComprobante,

    // Venta presencial: sin cliente → cliente genérico. El precio es el del producto en este momento.
    async crear({ idCliente, metodo, items }, usuario) {
      if (!METODOS_PAGO.includes(metodo)) throw new ValidationError(`Método de pago no válido. Permitidos: ${METODOS_PAGO.join(', ')}.`)
      const lineas = prepararLineas(items)
      const cliente = idCliente ? await clienteRepository.buscarPorId(idCliente) : await clienteRepository.generico()
      if (!cliente) throw new ValidationError(`El cliente ${idCliente} no existe.`)

      const id = await repo.crear({
        fecha: reloj(), canal: CANALES.PRESENCIAL, metodo, pagoUnico: true, descontarStock: true,
        idCliente: cliente.id, empleado: comun.empleadoDe(usuario), idUsuario: comun.idUsuario(usuario), lineas: await comun.conPrecios(lineas),
      })
      return comun.detalle(id)
    },

    // Anular: solo el administrador, con su contraseña; devuelve el stock
    async cambiarEstado(id, { estado, password, motivo = null }, usuario) {
      const venta = await comun.obtenerExistente(id)
      comun.exigirTransicion(venta, estado)
      if (estado === ESTADO_ANULADO) await comun.autorizarAnulacion(usuario, password)
      await repo.cambiarEstado(venta.id, {
        estadoActual: venta.estado, estado, motivo: motivo?.trim() || null, idUsuario: comun.idUsuario(usuario), ahora: reloj(),
        stock: estado === ESTADO_ANULADO ? 'devolver' : null,
      })
      return comun.detalle(venta.id)
    },
  }
}
