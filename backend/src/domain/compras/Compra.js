import { ValidationError } from '../shared/errors.js'

// Compras de insumos (tb_compras + tb_detalle_compra + tb_lote). Reglas validadas el 2026-12-08:
//  · Se registra todo junto: la compra, sus líneas y un lote por línea (todo o nada).
//  · El lote arranca con toda la cantidad comprada, en la unidad de stock del insumo.
//  · Proveedor e insumos activos; factura no futura; vencimiento no pasado; cantidad y valor > 0;
//    descuentos 0-100 %; IVA ≥ 0.
//  · La misma factura del mismo proveedor no se registra dos veces.
//  · El costo máximo del insumo sube si el costo neto por unidad de la línea lo supera (no baja al anular).
//  · Solo se anula (Registrada → Anulada, final). Las compras no se editan ni se eliminan.
//  · No se anula si ya se usó parte de algún lote; los lotes anulados quedan como historial y no cuentan en el stock.
export const ESTADOS_COMPRA = { REGISTRADA: 'registrada', ANULADA: 'anulada' }
export const MAX_FACTURA = 40
export const MAX_LINEAS = 100
// Topes de las columnas: numeric(12,3) para cantidades y numeric(12,2) para dinero
const MAX_CANTIDAD = 999_999_999
const MAX_DINERO = 9_999_999_999

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

// Fecha de hoy en Colombia como "yyyy-mm-dd" (el servidor puede estar en otra zona horaria)
export const hoyColombia = (ahora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora)

export const normalizarFactura = (numero) => String(numero ?? '').trim().replace(/\s+/g, ' ')
export const claveFactura = (numero) => normalizarFactura(numero).toLocaleLowerCase('es')

const redondear3 = (n) => Math.round(n * 1000) / 1000

const esFechaValida = (texto) => {
  if (!FECHA.test(texto)) return false
  const [y, m, d] = texto.split('-').map(Number)
  const fecha = new Date(Date.UTC(y, m - 1, d))
  return fecha.getUTCFullYear() === y && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d
}

const porcentaje = (valor, etiqueta) => {
  const n = Number(valor ?? 0)
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new ValidationError(`${etiqueta} debe estar entre 0 y 100 %`)
  return n
}

// ---------- Cálculos (mismas fórmulas que la pantalla) ----------

// Subtotal de una línea: cantidad × valor unitario menos su descuento (%)
export const subtotalLinea = ({ cantidad, valorUnitario, descuento = 0 }) =>
  Math.round(cantidad * valorUnitario * (1 - descuento / 100))

// Costo neto por unidad de una línea (con su descuento): con él sube el costo máximo del insumo
export const costoUnitarioNeto = ({ valorUnitario, descuento = 0 }) => Math.round(valorUnitario * (1 - descuento / 100))

// Total = suma de subtotales − descuento general (%) + IVA total de la factura
export function calcularTotales({ detalle, descuento = 0, ivaTotal = 0 }) {
  const lineas = detalle.map((l) => ({ ...l, subtotal: subtotalLinea(l) }))
  const subtotal = lineas.reduce((suma, l) => suma + l.subtotal, 0)
  return { detalle: lineas, subtotal, total: Math.round(subtotal * (1 - descuento / 100)) + ivaTotal }
}

// ---------- Validación ----------

// Valida y deja lista una compra nueva (proveedor e insumos activos se revisan en el caso de uso)
export function prepararCompra(datos, { hoy = hoyColombia() } = {}) {
  const idProveedor = Number(datos.idProveedor)
  if (!Number.isInteger(idProveedor) || idProveedor <= 0) throw new ValidationError('Elige el proveedor')

  const numeroFactura = normalizarFactura(datos.numeroFactura)
  if (!numeroFactura) throw new ValidationError('El número de factura es obligatorio')
  if (numeroFactura.length > MAX_FACTURA) throw new ValidationError(`El número de factura no puede pasar de ${MAX_FACTURA} caracteres`)

  const fechaFactura = String(datos.fechaFactura ?? '')
  if (!esFechaValida(fechaFactura)) throw new ValidationError('La fecha de la factura no es válida')
  if (fechaFactura > hoy) throw new ValidationError('La fecha de la factura no puede ser futura')

  const horaFactura = datos.horaFactura ? String(datos.horaFactura) : null
  if (horaFactura && !HORA.test(horaFactura)) throw new ValidationError('La hora de la factura debe tener el formato HH:MM')

  const descuento = porcentaje(datos.descuento, 'El descuento general')
  const ivaTotal = Number(datos.ivaTotal ?? 0)
  if (!Number.isFinite(ivaTotal) || ivaTotal < 0 || ivaTotal > MAX_DINERO) throw new ValidationError('El IVA no puede ser negativo ni tan alto')

  if (!Array.isArray(datos.detalle) || datos.detalle.length === 0) {
    throw new ValidationError('La compra necesita al menos un insumo')
  }
  if (datos.detalle.length > MAX_LINEAS) throw new ValidationError(`Una compra no puede tener más de ${MAX_LINEAS} líneas`)

  const detalle = datos.detalle.map((l, i) => {
    const n = i + 1
    const idInsumo = Number(l.idInsumo)
    if (!Number.isInteger(idInsumo) || idInsumo <= 0) throw new ValidationError(`Línea ${n}: elige el insumo`)
    const cantidad = Number(l.cantidad)
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > MAX_CANTIDAD) throw new ValidationError(`Línea ${n}: la cantidad debe ser mayor a 0`)
    const valorUnitario = Number(l.valorUnitario)
    if (!Number.isFinite(valorUnitario) || valorUnitario <= 0 || valorUnitario > MAX_DINERO) {
      throw new ValidationError(`Línea ${n}: el valor unitario debe ser mayor a 0`)
    }
    const fechaVencimiento = String(l.fechaVencimiento ?? '')
    if (!esFechaValida(fechaVencimiento)) throw new ValidationError(`Línea ${n}: el vencimiento no es válido`)
    if (fechaVencimiento < hoy) throw new ValidationError(`Línea ${n}: el vencimiento no puede ser una fecha pasada`)
    return {
      idInsumo,
      cantidad: redondear3(cantidad),
      valorUnitario: Math.round(valorUnitario * 100) / 100,
      descuento: porcentaje(l.descuento, `Línea ${n}: el descuento`),
      fechaVencimiento,
    }
  })

  const notas = String(datos.notas ?? '').trim() || null
  return { idProveedor, numeroFactura, fechaFactura, horaFactura, descuento, ivaTotal: Math.round(ivaTotal * 100) / 100, notas, detalle }
}
