import { ConflictError, ValidationError } from '../shared/errors.js'

// Ventas (tb_ventas): presenciales, de la página y pedidos (canal "encargo", ver abajo).
// Estados: pendiente → pago parcial → en proceso → completado. "anulado" es final; una venta
// completada solo puede anularse. El stock del producto se descuenta al registrar la venta y vuelve al anularla.
export const ESTADOS_VENTA = ['pendiente', 'pago parcial', 'en proceso', 'completado', 'anulado']
// Ventas del panel y de la página: solo pendiente → completado, y anulado (los otros son de los pedidos)
export const ESTADOS_VENTA_DIRECTA = ['pendiente', 'completado', 'anulado']
export const ESTADO_ANULADO = 'anulado'
export const METODOS_PAGO = ['efectivo', 'tarjeta', 'transferencia']
export const CANALES = Object.freeze({ PAGINA: 'pagina', PRESENCIAL: 'presencial', ENCARGO: 'encargo' })
export const MAX_LINEAS_VENTA = 50
export const MAX_CANTIDAD_VENTA = 10_000

export const esTransicionValida = (actual, nuevo, estados = ESTADOS_VENTA) => {
  if (!estados.includes(nuevo) || actual === nuevo || actual === ESTADO_ANULADO) return false
  if (actual === 'completado') return nuevo === ESTADO_ANULADO
  return true
}

// Comprobantes: un pago del 100 % o dos del 50 % (pago dividido, solo en pedidos)
export const pagosPermitidos = (venta) => (venta.pagoUnico ? 1 : 2)

// Productos vendidos: [{ idProducto, cantidad }] sin repetir, con cantidades enteras > 0
export function prepararLineas(items) {
  if (!Array.isArray(items) || items.length === 0) throw new ValidationError('La venta necesita al menos un producto.')
  if (items.length > MAX_LINEAS_VENTA) throw new ValidationError(`Una venta admite máximo ${MAX_LINEAS_VENTA} productos.`)
  const vistos = new Set()
  return items.map(({ idProducto, cantidad }) => {
    const id = Number(idProducto)
    const n = Number(cantidad)
    if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Producto no válido.')
    if (!Number.isInteger(n) || n <= 0 || n > MAX_CANTIDAD_VENTA) {
      throw new ValidationError('La cantidad de cada producto debe ser un entero mayor a 0.')
    }
    if (vistos.has(id)) throw new ValidationError('No se puede repetir un producto en la venta.')
    vistos.add(id)
    return { idProducto: id, cantidad: n }
  })
}

// Total y unidades a partir del detalle ({ cantidad, precioUnitario })
export const calcularTotales = (items) => ({
  total: items.reduce((s, i) => s + i.cantidad * i.precioUnitario, 0),
  productos: items.reduce((s, i) => s + i.cantidad, 0),
})

// Revisa que el stock alcance para TODA la venta. `stock`: Map idProducto → { nombre, stock }.
export function validarStock(lineas, stock) {
  const faltantes = lineas
    .map((l) => ({ ...l, ...stock.get(l.idProducto) }))
    .filter((l) => (l.stock ?? 0) < l.cantidad)
    .map((l) => ({ idProducto: l.idProducto, nombre: l.nombre, pedido: l.cantidad, disponible: l.stock ?? 0 }))
  if (faltantes.length > 0) {
    const texto = faltantes.map((f) => `${f.nombre} (hay ${f.disponible}, se piden ${f.pedido})`).join(', ')
    throw new ConflictError(`No hay stock suficiente: ${texto}.`, faltantes)
  }
}

// ---------- Pedidos (canal "encargo") ----------
// No descuentan stock al crearse: se fabrican por encargo. El stock se revisa y descuenta al pasar a
// "completado" (entrega) y vuelve si se anula un pedido completado.

export const ESTADOS_CON_PAGO_MINIMO = ['en proceso', 'completado']
export const MAX_DIAS_ENTREGA = 180

// Pago mínimo para producir o entregar: el primer comprobante (100 % en pago único, 50 % en pago dividido)
export const tienePagoMinimo = (venta) => venta.comprobantes.some((c) => c.slot === 1)

export const motivoSinPagoMinimo = (venta) =>
  `El pedido ${venta.id} necesita ${venta.pagoUnico ? 'el comprobante del pago (100 %)' : 'al menos el primer comprobante (50 %)'} antes de producirse o entregarse.`

// Fecha de entrega: posterior a este momento y dentro de los próximos MAX_DIAS_ENTREGA días
export function validarEntrega(fechaEntrega, ahora) {
  const entrega = new Date(fechaEntrega)
  if (Number.isNaN(entrega.getTime())) throw new ValidationError('La fecha de entrega no es válida.')
  if (entrega <= ahora) throw new ValidationError('La entrega debe ser posterior a este momento.')
  if (entrega - ahora > MAX_DIAS_ENTREGA * 86_400_000) {
    throw new ValidationError(`La entrega no puede ser a más de ${MAX_DIAS_ENTREGA} días.`)
  }
  return entrega
}
