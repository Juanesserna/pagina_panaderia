import bcrypt from 'bcryptjs'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import { ESTADO_ANULADO, calcularTotales, esTransicionValida, pagosPermitidos } from '../../domain/ventas/Venta.js'
import { leerImagenComprobante } from '../../domain/ventas/Comprobante.js'
import { tienePermiso } from '../../domain/auth/permisos.js'

// Piezas comunes de Ventas y Pedidos (los dos viven en tb_ventas y usan el mismo repositorio).
// `nombre`: 'venta' o 'pedido', para los mensajes. `canales`: los que maneja ese módulo.
const MINUTOS_ENLACE = 10

export function crearComunVentas({
  repo, productoRepository, usuarioRepository, almacenArchivos, reloj, nombre, canales, permisoAnular, estados,
}) {
  const elNombre = (id) => `${nombre === 'venta' ? 'La' : 'El'} ${nombre} ${id}`
  const femenino = nombre === 'venta'
  const anulado = femenino ? 'anulada' : 'anulado'
  const este = femenino ? 'Esta' : 'Este'

  const conTotales = (venta) => {
    const items = venta.items.map((i) => ({ ...i, subtotal: i.cantidad * i.precioUnitario }))
    return { ...venta, items, ...calcularTotales(items), pagosPermitidos: pagosPermitidos(venta) }
  }

  // Sin la ruta interna; con enlace solo al ver el detalle
  const sinRutas = (venta) => ({ ...venta, comprobantes: venta.comprobantes.map(({ slot, fecha }) => ({ slot, fecha })) })

  const conEnlaces = async (venta) => ({
    ...venta,
    comprobantes: await Promise.all(venta.comprobantes.map(async ({ slot, fecha, ruta }) => ({
      slot, fecha, url: await almacenArchivos.urlFirmada(ruta, MINUTOS_ENLACE * 60),
    }))),
  })

  const obtenerExistente = async (id) => {
    const venta = await repo.buscarPorId(id)
    if (!venta || !canales.includes(venta.canal)) throw new NotFoundError(`${elNombre(id)} no existe`)
    return venta
  }

  const detalle = async (id) => conEnlaces(conTotales(await obtenerExistente(id)))

  const idUsuario = (usuario) => (Number.isInteger(Number(usuario?.id)) ? Number(usuario.id) : null)

  // Empleado de la sesión (quien registra la venta); null si quien la hace es un cliente
  const empleadoDe = (usuario) =>
    usuario?.tipoPerfil === 'Empleado' && usuario.idPerfil != null ? { id: usuario.idPerfil, nombre: usuario.nombre } : null

  // 400 (no 401): una contraseña mal escrita no debe cerrar la sesión
  const verificarPassword = async (usuario, password) => {
    if (!password) throw new ValidationError('Ingresa tu contraseña para confirmar.')
    const cuenta = (await usuarioRepository.buscarPorId(usuario?.id)) ?? (await usuarioRepository.buscarPorId(Number(usuario?.id)))
    if (!cuenta || !(await bcrypt.compare(password, cuenta.passwordHash))) {
      throw new ValidationError('La contraseña no es correcta.')
    }
  }

  const exigirTransicion = (venta, estado) => {
    if (!esTransicionValida(venta.estado, estado, estados)) {
      throw new ConflictError(`${elNombre(venta.id)} no puede pasar de "${venta.estado}" a "${estado}".`)
    }
  }

  // Anula quien tenga el permiso (por defecto, el Gerente), con su contraseña
  const autorizarAnulacion = async (usuario, password) => {
    if (!tienePermiso(usuario?.permisos, ...permisoAnular)) throw new ForbiddenError(`No tienes permiso para anular ${nombre}s.`)
    await verificarPassword(usuario, password)
  }

  // Cada producto debe existir, estar activo y a la venta; el precio es el de este momento
  const conPrecios = async (lineas) => {
    const resultado = []
    for (const linea of lineas) {
      const p = await productoRepository.buscarPorId(linea.idProducto)
      if (!p) throw new ValidationError(`El producto ${linea.idProducto} no existe.`)
      if (p.estado !== 'ACTIVO') throw new ValidationError(`"${p.nombre}" ya no está disponible.`)
      if (!p.esVendible || !(p.precio > 0)) throw new ValidationError(`"${p.nombre}" no está a la venta.`)
      resultado.push({ ...linea, precioUnitario: p.precio })
    }
    return resultado
  }

  // Productos activos, vendibles y con precio, con su stock actual
  const catalogo = async () => {
    const { datos } = await productoRepository.buscarConFiltros({ pagina: 1, limite: 100_000 })
    return datos
      .filter((p) => p.estado === 'ACTIVO' && p.esVendible && p.precio > 0)
      .map((p) => ({ id: p.id, nombre: p.nombre, precio: p.precio, stock: p.stock, unidad: p.unidadMedida, categoria: p.categoria }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }

  // Sube (o reemplaza) el comprobante de un pago. Si aún faltan pagos, queda en "pago parcial".
  async function subirComprobante(id, slot, { imagen }, usuario) {
    const venta = await obtenerExistente(id)
    if (venta.estado === ESTADO_ANULADO) throw new ConflictError(`${elNombre(venta.id)} está ${anulado}.`)
    if (!Number.isInteger(slot) || slot < 1 || slot > pagosPermitidos(venta)) {
      throw new ValidationError(`${este} ${nombre} admite ${pagosPermitidos(venta)} comprobante(s).`)
    }
    if (slot === 2 && !venta.comprobantes.some((c) => c.slot === 1)) {
      throw new ValidationError('Primero sube el comprobante del primer pago.')
    }
    const { contenido, tipo, extension } = leerImagenComprobante(imagen)
    const ahora = reloj()
    const ruta = `ventas/${venta.id}/pago-${slot}-${ahora.getTime()}.${extension}`

    const subidos = new Set([...venta.comprobantes.map((c) => c.slot), slot]).size
    const nuevoEstado = subidos < pagosPermitidos(venta) && venta.estado === 'pendiente' ? 'pago parcial' : null

    await almacenArchivos.guardar(ruta, contenido, tipo)
    let anterior
    try {
      anterior = await repo.guardarComprobante(venta.id, { slot, ruta, fecha: ahora, nuevoEstado, idUsuario: idUsuario(usuario), ahora })
    } catch (err) {
      await almacenArchivos.eliminar(ruta).catch(() => {})
      throw err
    }
    if (anterior) await almacenArchivos.eliminar(anterior).catch(() => {}) // el reemplazado ya no se usa
    return detalle(venta.id)
  }

  return {
    conTotales, sinRutas, obtenerExistente, detalle, idUsuario, empleadoDe, exigirTransicion, autorizarAnulacion,
    conPrecios, catalogo, subirComprobante,
    listar: async () => (await repo.listar({ canales })).map((v) => sinRutas(conTotales(v))),
  }
}
