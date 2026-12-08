import bcrypt from 'bcryptjs'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import {
  CANALES,
  ESTADO_ANULADO,
  METODOS_PAGO,
  calcularTotales,
  esTransicionValida,
  pagosPermitidos,
  prepararLineas,
} from '../../domain/ventas/Venta.js'
import { leerImagenComprobante } from '../../domain/ventas/Comprobante.js'

// Casos de uso de Ventas (panel: presenciales y las de la página). El repositorio (memoria o Postgres) cumple:
//   listar({ canales }) · buscarPorId(id)
//   crear(datos) → revisa el stock y lo descuenta en la misma transacción
//   cambiarEstado(id, { estado, motivo, idUsuario, ahora, devolverStock })
//   guardarComprobante(id, { slot, ruta, fecha, nuevoEstado, idUsuario, ahora }) → ruta anterior (o null)
// Cada venta trae { id, fecha, canal, estado, metodo, pagoUnico, cliente: { id, nombre, tipoDocumento,
// numeroDocumento, generico }, items: [{ idProducto, nombre, cantidad, precioUnitario }],
// comprobantes: [{ slot, fecha, ruta }], historial: [{ estado, fecha, motivo }] }.
// Aquí se suman total y unidades, y la ruta de cada comprobante se cambia por un enlace que vence.
const CANALES_PANEL = [CANALES.PRESENCIAL, CANALES.PAGINA]
const MINUTOS_ENLACE = 10

export function crearCasosVentas({
  ventaRepository: repo, productoRepository, clienteRepository, usuarioRepository, almacenArchivos, reloj = () => new Date(),
}) {
  const conTotales = (venta) => {
    const items = venta.items.map((i) => ({ ...i, subtotal: i.cantidad * i.precioUnitario }))
    return { ...venta, items, ...calcularTotales(items), pagosPermitidos: pagosPermitidos(venta) }
  }

  // Sin la ruta interna; con enlace solo al ver el detalle
  const sinRutas = (venta) => ({ ...venta, comprobantes: venta.comprobantes.map(({ slot, fecha }) => ({ slot, fecha })) })

  const obtenerExistente = async (id) => {
    const venta = await repo.buscarPorId(id)
    if (!venta || !CANALES_PANEL.includes(venta.canal)) throw new NotFoundError(`La venta ${id} no existe`)
    return venta
  }

  const conEnlaces = async (venta) => ({
    ...venta,
    comprobantes: await Promise.all(venta.comprobantes.map(async ({ slot, fecha, ruta }) => ({
      slot, fecha, url: await almacenArchivos.urlFirmada(ruta, MINUTOS_ENLACE * 60),
    }))),
  })

  const verificarPassword = async (usuario, password) => {
    if (!password) throw new ValidationError('Ingresa tu contraseña de administrador.')
    const cuenta = (await usuarioRepository.buscarPorId(usuario?.id)) ?? (await usuarioRepository.buscarPorId(Number(usuario?.id)))
    // 400 (no 401): una contraseña mal escrita no debe cerrar la sesión
    if (!cuenta || !(await bcrypt.compare(password, cuenta.passwordHash))) {
      throw new ValidationError('La contraseña no es correcta.')
    }
  }

  const idUsuario = (usuario) => (Number.isInteger(Number(usuario?.id)) ? Number(usuario.id) : null)

  return {
    listar: async () => (await repo.listar({ canales: CANALES_PANEL })).map((v) => sinRutas(conTotales(v))),

    obtener: async (id) => conEnlaces(conTotales(await obtenerExistente(id))),

    // Productos que se pueden vender: activos, vendibles y con precio, con su stock actual
    async catalogo() {
      const { datos } = await productoRepository.buscarConFiltros({ pagina: 1, limite: 100_000 })
      return datos
        .filter((p) => p.estado === 'ACTIVO' && p.esVendible && p.precio > 0)
        .map((p) => ({ id: p.id, nombre: p.nombre, precio: p.precio, stock: p.stock, unidad: p.unidadMedida, categoria: p.categoria }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    },

    // Venta presencial: sin cliente → cliente genérico. El precio es el del producto en este momento.
    async crear({ idCliente, metodo, items }, usuario) {
      if (!METODOS_PAGO.includes(metodo)) throw new ValidationError(`Método de pago no válido. Permitidos: ${METODOS_PAGO.join(', ')}.`)
      const lineas = prepararLineas(items)
      const cliente = idCliente ? await clienteRepository.buscarPorId(idCliente) : await clienteRepository.generico()
      if (!cliente) throw new ValidationError(`El cliente ${idCliente} no existe.`)

      const conPrecio = []
      for (const linea of lineas) {
        const p = await productoRepository.buscarPorId(linea.idProducto)
        if (!p) throw new ValidationError(`El producto ${linea.idProducto} no existe.`)
        if (p.estado !== 'ACTIVO') throw new ValidationError(`"${p.nombre}" está inactivo.`)
        if (!p.esVendible || !(p.precio > 0)) throw new ValidationError(`"${p.nombre}" no está a la venta.`)
        conPrecio.push({ ...linea, precioUnitario: p.precio })
      }

      const id = await repo.crear({
        fecha: reloj(), canal: CANALES.PRESENCIAL, metodo, pagoUnico: true,
        idCliente: cliente.id, idUsuario: idUsuario(usuario), lineas: conPrecio,
      })
      return conEnlaces(conTotales(await obtenerExistente(id)))
    },

    // Anular: solo el administrador, con su contraseña; devuelve el stock
    async cambiarEstado(id, { estado, password, motivo = null }, usuario) {
      const venta = await obtenerExistente(id)
      if (!esTransicionValida(venta.estado, estado)) {
        throw new ConflictError(`La venta ${venta.id} no puede pasar de "${venta.estado}" a "${estado}".`)
      }
      if (estado === ESTADO_ANULADO) {
        if (usuario?.rol !== 'admin') throw new ForbiddenError('Solo el administrador puede anular ventas.')
        await verificarPassword(usuario, password)
      }
      await repo.cambiarEstado(venta.id, {
        estado, motivo: motivo?.trim() || null, idUsuario: idUsuario(usuario), ahora: reloj(),
        devolverStock: estado === ESTADO_ANULADO,
      })
      return conEnlaces(conTotales(await obtenerExistente(venta.id)))
    },

    // Sube (o reemplaza) el comprobante de un pago. Si aún faltan pagos, la venta queda en "pago parcial".
    async subirComprobante(id, slot, { imagen }, usuario) {
      const venta = await obtenerExistente(id)
      if (venta.estado === ESTADO_ANULADO) throw new ConflictError(`La venta ${venta.id} está anulada.`)
      if (!Number.isInteger(slot) || slot < 1 || slot > pagosPermitidos(venta)) {
        throw new ValidationError(`Esta venta admite ${pagosPermitidos(venta)} comprobante(s).`)
      }
      if (slot === 2 && !venta.comprobantes.some((c) => c.slot === 1)) {
        throw new ValidationError('Primero sube el comprobante del primer pago.')
      }
      const { contenido, tipo, extension } = leerImagenComprobante(imagen)
      const ahora = reloj()
      const ruta = `ventas/${venta.id}/pago-${slot}-${ahora.getTime()}.${extension}`

      const subidos = new Set([...venta.comprobantes.map((c) => c.slot), slot]).size
      const nuevoEstado = subidos < pagosPermitidos(venta) && venta.estado !== 'pago parcial' &&
        esTransicionValida(venta.estado, 'pago parcial') ? 'pago parcial' : null

      await almacenArchivos.guardar(ruta, contenido, tipo)
      let anterior
      try {
        anterior = await repo.guardarComprobante(venta.id, { slot, ruta, fecha: ahora, nuevoEstado, idUsuario: idUsuario(usuario), ahora })
      } catch (err) {
        await almacenArchivos.eliminar(ruta).catch(() => {})
        throw err
      }
      if (anterior) await almacenArchivos.eliminar(anterior).catch(() => {}) // el reemplazado ya no se usa
      return conEnlaces(conTotales(await obtenerExistente(venta.id)))
    },
  }
}
