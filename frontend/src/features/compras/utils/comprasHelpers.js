// Funciones puras del dominio "compras": no usan React ni acceden a datos.
// (El generador de claves usa Date/Math.random: es de "dominio", no de render.)
import { CATEGORIA_MIXTA, ESTADO, estadoOptions } from '../constants/compras.constants'

const pad = (n) => String(n).padStart(2, '0')

// ---------- Texto y dinero ----------

// Minúsculas y sin tildes, para comparar/buscar texto
export const normalizarTexto = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

// 45000 → "$45.000"
export const formatearMoneda = (valor) => `$${(Number(valor) || 0).toLocaleString('es-CO')}`

// ---------- Catálogos (vienen de los módulos de Proveedores e Insumos) ----------

export const nombreProveedor = (proveedores, proveedorId) =>
  proveedores.find((p) => p.id === proveedorId)?.nombre ?? `Proveedor ${proveedorId}`

export const opcionesProveedor = (proveedores) => proveedores.map((p) => ({ value: p.id, label: p.nombre }))

export const opcionesInsumo = (insumos) => insumos.map((i) => ({ value: i.id, label: i.nombre }))

export const buscarInsumo = (insumos, idInsumo) => insumos.find((i) => i.id === idInsumo)

// La categoría de la orden se deriva de sus insumos: si todos son de la misma, esa; si hay varias, "Mixto".
export const derivarCategoria = (items, insumos) => {
  const categorias = new Set(items.map((i) => buscarInsumo(insumos, i.idInsumo)?.categoria).filter(Boolean))
  if (categorias.size === 1) return [...categorias][0]
  return categorias.size > 1 ? CATEGORIA_MIXTA : ''
}

// ---------- Reglas de negocio ----------

// Registrada puede pasar a Anulado; Anulado es final (no cambia de estado).
export const esTransicionValida = (actual, nuevo) => {
  if (actual === nuevo) return true
  if (actual === ESTADO.ANULADO) return false
  return actual === ESTADO.REGISTRADA && nuevo === ESTADO.ANULADO
}

export const opcionesEstadoParaFila = (actual) => estadoOptions.filter((o) => esTransicionValida(actual, o.value))

// ---------- Cálculos ----------

// Subtotal de una línea: cantidad × valor unitario menos su descuento (%). El IVA va aparte.
export const subtotalLinea = (item) =>
  Math.round((Number(item.cantidad) || 0) * (Number(item.valorUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100))

export const calcularSubtotal = (items) => items.reduce((suma, i) => suma + subtotalLinea(i), 0)

// IVA sugerido: la suma del IVA escrito en cada insumo
export const sumarIva = (items) => items.reduce((suma, i) => suma + (Number(i.iva) || 0), 0)

// Total = subtotal − descuento general (%) + IVA total
export const calcularTotal = ({ subtotal, descuento = 0, ivaTotal = 0 }) =>
  Math.round(subtotal * (1 - descuento / 100)) + (Number(ivaTotal) || 0)

// Costo neto por unidad de una línea (con su descuento): con él se actualiza el costo máximo del insumo
export const costoUnitarioNeto = (item) =>
  Math.round((Number(item.valorUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100))

// ---------- Fechas ----------

// "dd/mm/yyyy" → Date
export const parseFechaCompra = (compra) => {
  const [d, m, y] = compra.fecha.split('/').map(Number)
  return new Date(y, m - 1, d)
}

export const fechaHoyFormateada = (hoy = new Date()) => `${pad(hoy.getDate())}/${pad(hoy.getMonth() + 1)}/${hoy.getFullYear()}`

// Fecha de hoy como "yyyy-mm-dd" (formato de los <input type="date">)
export const hoyISO = (hoy = new Date()) => `${hoy.getFullYear()}-${pad(hoy.getMonth() + 1)}-${pad(hoy.getDate())}`

// "yyyy-mm-dd" → "dd/mm/yyyy"
export const formatearFechaISO = (iso) => {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

// ---------- Ids ----------

// Siguiente id disponible a partir de las compras existentes (id numérico puro)
export const siguienteIdCompra = (compras) => compras.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0) + 1

// Clave interna de cada línea del formulario (solo para React; el lote real lo crea Insumos al guardar)
export const generarClave = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

// ---------- Formulario ----------

export const crearItemVacio = () => ({
  clave: generarClave(),
  idInsumo: '',
  cantidad: 1,
  valorUnitario: 0,
  descuento: 0,
  iva: 0,
  fechaVencimiento: '',
})

// Valida el formulario completo. Devuelve { general: { campo: msg }, items: { clave: { campo: msg } } }
// solo con lo que tiene error; esValida(errores) dice si se puede guardar.
export const validarCompra = (form, { compras = [], hoy = hoyISO() } = {}) => {
  const general = {}
  if (!form.proveedorId) general.proveedorId = 'Elige el proveedor'

  const factura = form.numeroFactura.trim()
  if (!factura) general.numeroFactura = 'El número de factura es obligatorio'
  else if (compras.some((c) => c.proveedorId === form.proveedorId && normalizarTexto(c.numeroFactura) === normalizarTexto(factura))) {
    general.numeroFactura = 'Ya hay una compra de este proveedor con ese número de factura'
  }

  if (!form.fechaFactura) general.fechaFactura = 'La fecha de la factura es obligatoria'
  else if (form.fechaFactura > hoy) general.fechaFactura = 'La fecha de la factura no puede ser futura'

  const items = {}
  for (const item of form.items) {
    const e = {}
    if (!item.idInsumo) e.idInsumo = 'Elige el insumo'
    if (!(Number(item.cantidad) > 0)) e.cantidad = 'Debe ser mayor a 0'
    if (!(Number(item.valorUnitario) > 0)) e.valorUnitario = 'Debe ser mayor a 0'
    if (!item.fechaVencimiento) e.fechaVencimiento = 'El vencimiento es obligatorio'
    else if (item.fechaVencimiento < hoy) e.fechaVencimiento = 'No puede ser una fecha pasada'
    if (Object.keys(e).length > 0) items[item.clave] = e
  }
  return { general, items }
}

export const esValida = (errores) => Object.keys(errores.general).length === 0 && Object.keys(errores.items).length === 0

// Arma la orden que se guarda a partir de lo que el usuario llenó (los lotes los agrega el servicio)
export const construirCompra = ({ id, fecha, proveedorId, estado, numeroFactura, fechaFactura, horaFacturacion, descuento, ivaTotal, notas, items, insumos }) => {
  const subtotal = calcularSubtotal(items)
  return {
    id,
    fecha,
    proveedorId,
    categoria: derivarCategoria(items, insumos),
    estado,
    numeroFactura: numeroFactura.trim(),
    fechaFactura,
    horaFacturacion,
    descuento,
    ivaTotal: Number(ivaTotal) || 0,
    total: calcularTotal({ subtotal, descuento, ivaTotal }),
    detalle: items.map((i) => {
      const insumo = buscarInsumo(insumos, i.idInsumo)
      return {
        idInsumo: i.idInsumo,
        nombre: insumo?.nombre ?? '',
        unidad: insumo?.unidad ?? '',
        cantidad: Number(i.cantidad),
        valorUnitario: Number(i.valorUnitario),
        descuento: Number(i.descuento) || 0,
        iva: Number(i.iva) || 0,
        subtotal: subtotalLinea(i),
        fechaVencimiento: i.fechaVencimiento,
      }
    }),
    notas: notas.trim(),
  }
}

// ---------- Filtros, orden y KPIs ----------

export const contarFiltrosActivos = (filtros) => Object.values(filtros).filter(Boolean).length

export const filtrarCompras = (compras, { busqueda, filtros, proveedores }) => {
  const q = normalizarTexto(busqueda.trim())
  const desde = filtros.fechaDesde ? new Date(`${filtros.fechaDesde}T00:00:00`) : null
  const hasta = filtros.fechaHasta ? new Date(`${filtros.fechaHasta}T23:59:59`) : null

  return compras.filter((c) => {
    if (q) {
      const texto = normalizarTexto(`${c.id} ${nombreProveedor(proveedores, c.proveedorId)} ${c.categoria} ${c.numeroFactura}`)
      if (!texto.includes(q)) return false
    }
    if (filtros.estado && c.estado !== filtros.estado) return false
    if (filtros.categoria && c.categoria !== filtros.categoria) return false
    if (filtros.proveedorId && c.proveedorId !== filtros.proveedorId) return false
    if (desde || hasta) {
      const fecha = parseFechaCompra(c)
      if (desde && fecha < desde) return false
      if (hasta && fecha > hasta) return false
    }
    return true
  })
}

// Cada columna ordenable (misma "key" que la columna de la tabla) sabe extraer el valor comparable.
const accesoresOrden = {
  id: (c) => Number(c.id) || 0,
  fecha: (c) => parseFechaCompra(c).getTime(),
  proveedor: (c, proveedores) => normalizarTexto(nombreProveedor(proveedores, c.proveedorId)),
  total: (c) => c.total,
}

export const ordenarCompras = (compras, key, dir, proveedores = []) => {
  const accesor = accesoresOrden[key]
  if (!accesor) return compras
  return [...compras].sort((a, b) => {
    const av = accesor(a, proveedores)
    const bv = accesor(b, proveedores)
    if (av < bv) return dir === 'asc' ? -1 : 1
    if (av > bv) return dir === 'asc' ? 1 : -1
    return 0
  })
}

// "Compras del mes" suma las órdenes registradas del mes de `hoy`.
export const calcularKpis = (compras, hoy = new Date()) => {
  const delMes = compras.filter((c) => {
    const f = parseFechaCompra(c)
    return c.estado === ESTADO.REGISTRADA && f.getMonth() === hoy.getMonth() && f.getFullYear() === hoy.getFullYear()
  })
  return {
    totalMes: delMes.reduce((suma, c) => suma + c.total, 0),
    registradas: compras.filter((c) => c.estado === ESTADO.REGISTRADA).length,
    anuladas: compras.filter((c) => c.estado === ESTADO.ANULADO).length,
  }
}
