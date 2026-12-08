import { ConflictError, ValidationError } from '../shared/errors.js'

// Órdenes de producción.
// Cada producto de la orden tiene su estado: pendiente → en proceso → completado (solo avanza).
// El estado de la orden se calcula a partir de sus productos; "cancelado" es el único manual.
export const ESTADOS_PRODUCTO = ['pendiente', 'en proceso', 'completado']
export const ESTADO_CANCELADO = 'cancelado'
export const MAX_PRODUCTOS_ORDEN = 50
export const MAX_CANTIDAD_ORDEN = 1_000_000

export const esEstadoFinal = (estado) => estado === 'completado' || estado === ESTADO_CANCELADO

// Un producto completado es definitivo y uno "en proceso" no vuelve a "pendiente"
export const esTransicionValida = (actual, nuevo) =>
  actual !== 'completado' && actual !== nuevo && (nuevo === 'en proceso' || nuevo === 'completado')

// Estado general de la orden. Una orden que ya estuvo "en proceso" no vuelve a "pendiente"
// aunque al editarla se quite el único producto iniciado.
export function calcularEstadoOrden(items, historial = []) {
  if (historial.at(-1)?.estado === ESTADO_CANCELADO) return ESTADO_CANCELADO
  if (items.length > 0 && items.every((i) => i.estado === 'completado')) return 'completado'
  const iniciada = items.some((i) => i.estado !== 'pendiente') || historial.some((h) => h.estado === 'en proceso')
  return iniciada ? 'en proceso' : 'pendiente'
}

// Productos pedidos: [{ idProducto, cantidad }] sin repetir, con cantidades enteras > 0
export function prepararItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError('La orden necesita al menos un producto.')
  }
  if (items.length > MAX_PRODUCTOS_ORDEN) {
    throw new ValidationError(`Una orden admite máximo ${MAX_PRODUCTOS_ORDEN} productos.`)
  }
  const vistos = new Set()
  return items.map(({ idProducto, cantidad }) => {
    const id = Number(idProducto)
    const n = Number(cantidad)
    if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Producto no válido.')
    if (!Number.isInteger(n) || n <= 0 || n > MAX_CANTIDAD_ORDEN) {
      throw new ValidationError('La cantidad de cada producto debe ser un entero mayor a 0.')
    }
    if (vistos.has(id)) throw new ValidationError('No se puede repetir un producto en la orden.')
    vistos.add(id)
    return { idProducto: id, cantidad: n }
  })
}

// Fecha prevista = solicitud + Σ(minutos por unidad × cantidad)
export const calcularFechaPrevista = (fechaSolicitud, items) => {
  const minutos = items.reduce((s, i) => s + (i.tiempoProduccion ?? 0) * i.cantidad, 0)
  return new Date(new Date(fechaSolicitud).getTime() + minutos * 60_000)
}

// ---- Insumos -------------------------------------------------------------------------------
// Las cantidades se manejan en milésimas de la unidad del insumo (enteros, sin errores de redondeo):
// 1 g = 1 milésima de kg · 1 ml = 1 milésima de L · 1 und = 1000 milésimas de und.
export const UNIDAD_STOCK_DE = { g: 'kg', ml: 'L', und: 'und' }
const aMilesimas = (cantidad, unidadFicha) => (unidadFicha === 'und' ? cantidad * 1000 : cantidad)
export const deMilesimas = (milesimas) => milesimas / 1000

// Insumos que gasta un producto para `cantidad` unidades, según su ficha técnica.
// Un intermedio de la receta se reemplaza por sus propios insumos, en proporción
// (80 g de masa = 0,08 kg de la ficha de la masa). `intermedios`: Map id → producto.
// Devuelve Map idInsumo → { milesimas, nombre, unidad }.
export function insumosDeProducto(producto, cantidad, intermedios) {
  const total = new Map()
  const sumar = (idInsumo, nombre, unidadFicha, milesimas) => {
    const actual = total.get(idInsumo) ?? { milesimas: 0, nombre, unidad: UNIDAD_STOCK_DE[unidadFicha] }
    actual.milesimas += milesimas
    total.set(idInsumo, actual)
  }
  for (const linea of producto.receta) {
    if (linea.origen === 'INSUMO') {
      sumar(linea.idComponente, linea.nombre, linea.unidad, aMilesimas(linea.cantidad * cantidad, linea.unidad))
      continue
    }
    const intermedio = intermedios.get(linea.idComponente)
    // Unidades del intermedio que se usan: g → kg y ml → L (ficha por 1 kg o 1 L); und se queda igual
    const unidades = linea.unidad === 'und' ? linea.cantidad * cantidad : (linea.cantidad * cantidad) / 1000
    for (const sub of intermedio.receta) {
      sumar(sub.idComponente, sub.nombre, sub.unidad, aMilesimas(sub.cantidad * unidades, sub.unidad))
    }
  }
  // Se redondea hacia arriba a la milésima: nunca se descuenta menos de lo que pide la ficha
  for (const v of total.values()) v.milesimas = Math.ceil(v.milesimas - 1e-6)
  return total
}

// Suma las necesidades de varios productos: Map idInsumo → { milesimas, nombre, unidad }
export function sumarNecesidades(listas) {
  const total = new Map()
  for (const lista of listas) {
    for (const [id, v] of lista) {
      const actual = total.get(id) ?? { ...v, milesimas: 0 }
      actual.milesimas += v.milesimas
      total.set(id, actual)
    }
  }
  return total
}

const textoCantidad = (milesimas, unidad) =>
  `${Number(deMilesimas(milesimas).toFixed(3)).toLocaleString('es-CO')} ${unidad}`

// Si algún insumo no alcanza para TODA la cantidad, la orden no se crea: lista los que faltan.
// `disponibles`: Map idInsumo → milésimas disponibles
export function validarDisponibilidad(necesidades, disponibles) {
  const faltantes = []
  for (const [idInsumo, { milesimas, nombre, unidad }] of necesidades) {
    const hay = disponibles.get(idInsumo) ?? 0
    if (hay < milesimas) {
      faltantes.push({
        idInsumo, nombre, unidad,
        necesario: deMilesimas(milesimas), disponible: deMilesimas(hay), falta: deMilesimas(milesimas - hay),
      })
    }
  }
  if (faltantes.length > 0) {
    const lista = faltantes.map((f) => `${f.nombre} (faltan ${textoCantidad(f.falta * 1000, f.unidad)})`).join(', ')
    throw new ConflictError(`No alcanzan los insumos para producir toda la cantidad: ${lista}.`, faltantes)
  }
}

// Reparte lo necesario entre los lotes, primero los que vencen antes.
// lotes: [{ idLote, milesimas, fechaVencimiento }] → [{ idLote, milesimas }]
export function repartirEnLotes(lotes, necesario) {
  const ordenados = [...lotes].sort((a, b) =>
    (a.fechaVencimiento ?? '9999-12-31').localeCompare(b.fechaVencimiento ?? '9999-12-31') || a.idLote - b.idLote)
  const usos = []
  let falta = necesario
  for (const lote of ordenados) {
    if (falta <= 0) break
    const toma = Math.min(lote.milesimas, falta)
    if (toma > 0) usos.push({ idLote: lote.idLote, milesimas: toma })
    falta -= toma
  }
  return usos
}

// ---- Órdenes automáticas -------------------------------------------------------------------
// Las franjas (tb_horario) están en hora de Colombia, que no cambia de horario en el año (UTC−5).
const ZONA = 'America/Bogota'
const OFFSET_COLOMBIA = '-05:00'

// Fecha "yyyy-mm-dd" y hora "HH:MM" de un instante, en Colombia
export function fechaHoraColombia(instante) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(instante).map((p) => [p.type, p.value])
  )
  return { fecha: `${partes.year}-${partes.month}-${partes.day}`, hora: `${partes.hour}:${partes.minute}` }
}

// Franja que está corriendo: la última que ya empezó hoy. Antes de la primera del día no hay ninguna.
// `franjas` = [{ id, nombre, hora: "HH:MM" }]. Devuelve { franja, fecha, inicio (Date) } o null.
export function franjaEnCurso(franjas, ahora) {
  const { fecha, hora } = fechaHoraColombia(ahora)
  const franja = [...franjas].sort((a, b) => a.hora.localeCompare(b.hora)).filter((f) => f.hora <= hora).at(-1)
  if (!franja) return null
  return { franja, fecha, inicio: new Date(`${fecha}T${franja.hora}:00${OFFSET_COLOMBIA}`) }
}
