// Funciones puras del dominio "ventas": no usan React ni acceden a datos.
import { estadoOptions } from '../constants/ventas.constants'

const pad = (n) => String(n).padStart(2, '0')

// ---------- Texto ----------

export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')

// Minúsculas y sin tildes, para comparar/buscar texto
export const normalizarTexto = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const contieneCaracterEspecial = (texto) => /[^a-zA-Z0-9À-ÿ\s]/.test(texto || '')

// ---------- Reglas de negocio ----------

// Comprobantes permitidos según pagoUnico:
// - pagoUnico = true  → 1 comprobante (100%)
// - pagoUnico = false → 2 comprobantes (50% c/u)
export const pagosPermitidos = (venta) => (venta?.pagoUnico === false ? 2 : 1)

export const esTransicionValida = (estadoActual, nuevoEstado) => {
  if (estadoActual === nuevoEstado) return true
  if (estadoActual === 'anulado') return false
  if (estadoActual === 'completado') return nuevoEstado === 'anulado'
  return true
}

export const opcionesEstadoParaFila = (estadoActual) =>
  estadoOptions.filter((o) => esTransicionValida(estadoActual, o.value))

export const obtenerNombreCliente = (venta) => {
  if (!venta) return 'No disponible'
  const nombre = venta.origen === 'manual'
    ? (venta.cliente?.trim() && venta.cliente.trim() !== 'Cliente no especificado' ? venta.cliente.trim() : null)
    : (venta.usuario?.trim() || null)
  if (nombre) return nombre
  if (venta.nit && String(venta.nit).trim()) return String(venta.nit).trim()
  return 'No disponible'
}

// Texto con el que se muestra un cliente en el buscador de la venta
export const etiquetaDeCliente = (c) => `${c.nit} — ${c.nombre}`

// Las ventas por página las hace el cliente: solo las manuales tienen empleado asociado.
// Línea "Atendido por" del comprobante: el empleado que la registró; las de la página no tienen
// empleado y las registradas antes de guardar quién las hizo quedan "Sin registrar"
export const atendidoPor = (venta) => {
  if (venta.canal === 'pagina') return 'Compra en línea'
  return venta.empleado?.nombre ?? 'Sin registrar'
}

// Siguiente id disponible a partir de las ventas existentes (2851 → 2852)
export const siguienteIdVenta = (ventas) => {
  return ventas.reduce((max, v) => Math.max(max, v.id), 0) + 1
}

// ---------- Fechas ----------

export const parseFechaVenta = (venta) => {
  const [d, m, y] = venta.fecha.split('/').map(Number)
  const [hh, mm] = (venta.hora || '00:00').split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

export const fechaHoyFormateada = () => {
  const ahora = new Date()
  return `${pad(ahora.getDate())}/${pad(ahora.getMonth() + 1)}/${ahora.getFullYear()}`
}

export const horaActualFormateada = () => {
  const ahora = new Date()
  return `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`
}

// ---------- Reglas de visibilidad / stock ----------

// El comprobante solo se puede ver cuando la venta ya está cerrada
export const puedeVerComprobante = (venta) => venta.estado === 'completado' || venta.estado === 'anulado'

// Sin stock si el producto (del catálogo de ventas) no tiene unidades disponibles
export const productoSinStock = (producto) => Boolean(producto) && !(producto.stock > 0)
