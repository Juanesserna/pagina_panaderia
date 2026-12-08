// TEMPORAL (fase 4.3): copia en memoria que todavía usan Compras y Notificaciones (fase 4.4) y las recetas de Productos (fase 4.5).
// La pantalla de este módulo ya trabaja con el backend; esto se borra cuando ellos se conecten.
// Llamadas a "API" del feature Insumos.
// Por ahora son mocks en memoria con delay simulado; cuando exista el
// backend real, solo hay que cambiar el cuerpo de cada función (misma firma).
import { initialCategorias, initialUnidadesMedida, initialInsumos } from './insumosMockData'
import { UNIDADES_STOCK } from '@shared/utils/unidades'

const DELAY_MS = 300

const categorias = initialCategorias
const unidadesMedida = initialUnidadesMedida

// "Base de datos" en memoria (se pierde al recargar; es solo para maquetar).
let insumos = [...initialInsumos]

function delay(value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), DELAY_MS))
}

export function getCategorias() {
  return categorias
}

export function getUnidadesMedida() {
  return unidadesMedida
}

// Unidades en las que se maneja el stock de un insumo (kg, L, und). g y ml son solo para la ficha.
export function getUnidadesStock() {
  return unidadesMedida.filter((u) => UNIDADES_STOCK.includes(u.abreviatura))
}

export function fetchInsumos() {
  return delay([...insumos])
}

export function createInsumo(data) {
  const nuevo = {
    // Insumos usan IDs desde 1001; Proveedores desde 2001 (no se cruzan).
    id: insumos.length ? Math.max(...insumos.map((i) => i.id)) + 1 : 1001,
    nombre: data.nombre,
    descripcion: data.descripcion,
    idCategoria: Number(data.idCategoria),
    idUnidadMedida: Number(data.idUnidadMedida),
    stockActual: 0,
    stockMinimo: Number(data.stockMinimo) || 0,
    costoMaximo: 0,
    estado: data.estado,
    lotes: [],
  }
  insumos = [...insumos, nuevo]
  return delay(nuevo)
}

export function updateInsumo(id, data) {
  insumos = insumos.map((i) =>
    i.id === id
      ? {
          ...i,
          nombre: data.nombre,
          descripcion: data.descripcion ?? i.descripcion,
          idCategoria: Number(data.idCategoria),
          idUnidadMedida: Number(data.idUnidadMedida),
          stockMinimo: Number(data.stockMinimo),
          estado: data.estado,
        }
      : i
  )
  return delay(insumos.find((i) => i.id === id))
}

export function deleteInsumo(id) {
  insumos = insumos.filter((i) => i.id !== id)
  return delay(true)
}

export function changeEstadoInsumo(id, nuevoEstado) {
  insumos = insumos.map((i) => (i.id === id ? { ...i, estado: nuevoEstado } : i))
  return delay(insumos.find((i) => i.id === id))
}

// ---------- Lotes que llegan desde Compras ----------
// Cada línea de una compra registrada crea un lote del insumo (tb_lote) y suma su cantidad al stock.
// El costo máximo sube si el valor neto pagado por unidad supera al registrado.
const redondear = (n) => Math.round(n * 1000) / 1000
const codigoLote = (id, fecha) => `LT-${fecha.replaceAll('-', '')}-${String(id).padStart(5, '0')}`

// lineas: [{ idInsumo, cantidad, costoUnitario, fechaVencimiento }] · fechaRecepcion: 'yyyy-mm-dd'
// Devuelve los lotes creados en el mismo orden de las líneas.
export function registrarLotesCompra({ idCompra, fechaRecepcion, lineas }) {
  const faltante = lineas.find((l) => !insumos.some((i) => i.id === l.idInsumo))
  if (faltante) return Promise.reject(new Error(`El insumo ${faltante.idInsumo} no existe`))

  let ultimoId = insumos.flatMap((i) => i.lotes).reduce((max, l) => Math.max(max, l.id), 0)
  const creados = lineas.map((linea) => {
    ultimoId += 1
    return {
      idInsumo: linea.idInsumo,
      costoUnitario: linea.costoUnitario,
      lote: {
        id: ultimoId,
        idCompra,
        codigoLote: codigoLote(ultimoId, fechaRecepcion),
        cantidadRecibida: linea.cantidad,
        cantidadDisponible: linea.cantidad,
        fechaRecepcion,
        fechaVencimiento: linea.fechaVencimiento,
      },
    }
  })

  insumos = insumos.map((i) => {
    const propios = creados.filter((c) => c.idInsumo === i.id)
    if (propios.length === 0) return i
    return {
      ...i,
      stockActual: redondear(i.stockActual + propios.reduce((s, c) => s + c.lote.cantidadRecibida, 0)),
      costoMaximo: Math.max(i.costoMaximo, ...propios.map((c) => c.costoUnitario)),
      lotes: [...i.lotes, ...propios.map((c) => c.lote)],
    }
  })
  return delay(creados.map((c) => ({ ...c.lote })))
}

// Al anular una compra sus lotes quedan en 0 y marcados como anulados (el historial se conserva).
// No se puede anular si ya se consumió parte de alguno de sus lotes.
export function anularLotesCompra(idCompra) {
  const usados = insumos.flatMap((i) =>
    i.lotes.filter((l) => l.idCompra === idCompra && l.cantidadDisponible < l.cantidadRecibida).map((l) => l.codigoLote)
  )
  if (usados.length > 0) {
    return Promise.reject(new Error(`Ya se usó parte del lote ${usados.join(', ')}; la compra no se puede anular`))
  }

  insumos = insumos.map((i) => {
    const delaCompra = i.lotes.filter((l) => l.idCompra === idCompra && !l.anulado)
    if (delaCompra.length === 0) return i
    return {
      ...i,
      stockActual: Math.max(0, redondear(i.stockActual - delaCompra.reduce((s, l) => s + l.cantidadDisponible, 0))),
      lotes: i.lotes.map((l) => (l.idCompra === idCompra ? { ...l, cantidadDisponible: 0, anulado: true } : l)),
    }
  })
  return delay(true)
}
