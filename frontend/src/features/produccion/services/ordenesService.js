// Puerta de acceso a las órdenes de producción (API /produccion), compartida con Pedidos y Notificaciones.
// Guarda la última lista recibida en un almacén suscribible: las pantallas la leen con useSyncExternalStore
// y cada operación reemplaza en él la orden que devuelve el backend.
import { http } from '@shared/api/http'
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import { crearItem, formatFecha, planificarEntrega } from '@features/produccion/utils/produccionHelpers'

const almacen = crearAlmacen([])
const catalogo = crearAlmacen({ productos: [], recetas: {}, tiempos: {}, unidades: {} })

let ordenesCargadas = false
let ordenesEnCamino = null
let catalogoEnCamino = null

const fecha = (iso) => (iso ? formatFecha(new Date(iso)) : '')

// Orden del backend → forma que usan las pantallas
const aOrdenUI = (o) => ({
  id: o.id,
  producto: o.automatica ? 'Automatica' : 'Manual',
  franja: o.franja ?? null, // franja de la orden automática (Mañana, Tarde...)
  items: o.items.map((i) => ({
    idProducto: i.idProducto,
    nombre: i.nombre,
    unidadMedida: i.unidad,
    cantidadSolicitada: i.cantidadSolicitada,
    cantidadProducida: i.cantidadProducida,
    estadoActual: i.estado,
    fechaEstado: fecha(i.fechaEstado),
  })),
  fechaSolicitud: fecha(o.fechaSolicitud),
  fechaInicio: fecha(o.fechaSolicitud),
  fechaPrevista: fecha(o.fechaPrevista),
  fechaFabricacion: fecha(o.fechaFabricacion),
  estado: o.estado,
  historial: o.historial.map((h) => ({ estado: h.estado, fechaEstado: fecha(h.fecha) })),
  // Quien la generó ({ id, nombre, documento }; null en las automáticas) y el panadero a cargo ({ id, nombre } | null)
  generadoPor: o.empleado ?? null,
  encargado: o.encargado ?? null,
  ventaId: o.idPedido ? String(o.idPedido) : null,
})

const guardarEnLista = (orden) =>
  almacen.actualizar((prev) => (prev.some((o) => o.id === orden.id) ? prev.map((o) => (o.id === orden.id ? orden : o)) : [orden, ...prev]))

const aLineas = (items) => items.map((i) => ({ idProducto: i.idProducto, cantidad: i.cantidadSolicitada }))

// Ejecuta la llamada y devuelve { ok, orden?, error? } con el mensaje del backend
async function operar(llamada) {
  try {
    const respuesta = await llamada()
    const orden = respuesta ? aOrdenUI(respuesta) : null
    if (orden) guardarEnLista(orden)
    return { ok: true, orden }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

function cargarOrdenes() {
  ordenesEnCamino ??= http
    .get('/produccion/ordenes')
    .then((lista) => {
      ordenesCargadas = true
      almacen.actualizar(lista.map(aOrdenUI))
      return { ok: true }
    })
    .catch((error) => ({ ok: false, error: error.message }))
    .finally(() => {
      ordenesEnCamino = null
    })
  return ordenesEnCamino
}

function cargarCatalogo() {
  catalogoEnCamino ??= http
    .get('/produccion/catalogo')
    .then((productos) => {
      catalogo.actualizar({
        productos,
        recetas: Object.fromEntries(productos.map((p) => [p.nombre, p.receta])),
        tiempos: Object.fromEntries(productos.map((p) => [p.nombre, p.tiempoProduccion])),
        unidades: Object.fromEntries(productos.map((p) => [p.nombre, p.unidad])),
      })
      return { ok: true }
    })
    .catch((error) => ({ ok: false, error: error.message }))
    .finally(() => {
      catalogoEnCamino = null
    })
  return catalogoEnCamino
}

// Órdenes no canceladas de un pedido, la más reciente primero. Un pedido puede tener varias: si una
// orden produjo menos de lo pedido, al completarse el backend crea otra con lo que faltó.
const ordenesDePedido = (idPedido, ordenes = almacen.obtener()) =>
  ordenes.filter((o) => o.ventaId === String(idPedido) && o.estado !== 'cancelado').sort((a, b) => b.id - a.id)

// La orden más reciente del pedido (una cancelada lo libera: se puede generar otra)
const ordenActivaDePedido = (idPedido, ordenes = almacen.obtener()) => ordenesDePedido(idPedido, ordenes)[0]

// Líneas de un pedido ({ nombre, cantidad }) como productos de una orden, sumando los repetidos.
const itemsDesdePedido = (lineas) => {
  const cantidades = new Map()
  for (const { nombre, cantidad } of lineas) cantidades.set(nombre, (cantidades.get(nombre) ?? 0) + cantidad)
  const { unidades } = catalogo.obtener()
  return [...cantidades].map(([nombre, cantidadSolicitada]) => ({ ...crearItem(nombre, unidades[nombre]), cantidadSolicitada }))
}

export const ordenesService = {
  obtener: almacen.obtener,
  suscribir: almacen.suscribir,
  cargada: () => ordenesCargadas,
  cargar: cargarOrdenes,
  // Carga la lista la primera vez que alguien la necesita
  asegurarCargada: () => (ordenesCargadas ? Promise.resolve({ ok: true }) : cargarOrdenes()),

  // Productos que se pueden producir: { productos, recetas, tiempos, unidades } (por nombre, que es único)
  catalogo: { obtener: catalogo.obtener, suscribir: catalogo.suscribir, cargar: cargarCatalogo },
  get tiempos() {
    return catalogo.obtener().tiempos
  },

  ordenActivaDePedido,
  ordenesDePedido,

  // idEncargado: número, null (sin asignar) o undefined (al editar: no se cambia)
  crear: (items, idEncargado = null) => operar(() => http.post('/produccion/ordenes', { items: aLineas(items), idEncargado })),
  actualizar: (id, items, idEncargado) =>
    operar(() => http.put(`/produccion/ordenes/${id}`, { items: aLineas(items), ...(idEncargado !== undefined && { idEncargado }) })),
  // Panaderos con cuenta activa que pueden quedar a cargo: [{ id, nombre }]
  encargados: () => http.get('/produccion/encargados'),
  // Si con este producto se completa la orden de un pedido y se produjo menos de lo pedido, el backend crea
  // otra orden con lo que faltó → ordenAdicional: { id, items } | { error, items } (sin orden) | null
  async cambiarEstadoProducto(id, idProducto, estado, cantidadProducida) {
    let ordenAdicional = null
    const res = await operar(async () => {
      const respuesta = await http.patch(`/produccion/ordenes/${id}/productos/${idProducto}`, {
        estado,
        ...(estado === 'completado' ? { cantidadProducida } : {}),
      })
      ordenAdicional = respuesta.ordenAdicional ?? null
      return respuesta
    })
    if (ordenAdicional?.id) await cargarOrdenes()
    return { ...res, ordenAdicional }
  },
  cancelar: (id, password) => operar(() => http.post(`/produccion/ordenes/${id}/cancelar`, { password })),
  async eliminar(id, password) {
    const res = await operar(() => http.delete(`/produccion/ordenes/${id}`, { password }))
    if (res.ok) almacen.actualizar((prev) => prev.filter((o) => o.id !== id))
    return res
  },

  // Pedidos: { items, minutos, inicio, fin, minutosFaltantes } para cumplir con la entrega ("DD/MM/YYYY HH:mm").
  planificar: (lineas, fechaEntrega, ahora = Date.now()) => {
    const items = itemsDesdePedido(lineas)
    // Las fechas no guardan segundos: se planifica desde el minuto en curso.
    const desde = Math.floor(ahora / 60000) * 60000
    return { items, ...planificarEntrega(items, catalogo.obtener().tiempos, fechaEntrega, desde) }
  },
}
