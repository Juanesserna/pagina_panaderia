// Notificaciones del panel contra /api/notificaciones (fase 5). Las crea el backend en el momento del
// evento (compras de la página, comprobantes, órdenes) y al revisar stock y lotes cada minuto; aquí solo
// se consultan y se marcan como leídas. El backend ya entrega solo las de los módulos del usuario y
// "leida" es la de cada usuario.
// Mientras haya una pantalla suscrita (campana o historial), se consultan cada minuto.
import { http } from '@shared/api/http'
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import { INTERVALO_REVISION_MS } from '../constants/notificaciones.constants'

// Notificación: { id, tipo, descripcion, fecha (ISO), leida, idVenta | idInsumo | idProducto | idOrden | idCompra }
const almacen = crearAlmacen([])

const cargar = async (peticion) => {
  try {
    almacen.actualizar(await peticion)
  } catch {
    // Sin conexión o sin permiso: se conserva lo último que se tenía
  }
}
const actualizarUna = (id, leida) => almacen.actualizar((prev) => prev.map((n) => (n.id === id ? { ...n, leida } : n)))

let monitores = 0
let intervalo = null

export const notificacionesService = {
  listar: () => almacen.obtener(),
  suscribir: almacen.suscribir,

  // Cambia en pantalla de una vez; si el backend falla, vuelve a como estaba
  async marcarLeida(id, leida = true) {
    const antes = almacen.obtener().find((n) => n.id === id)?.leida
    actualizarUna(id, leida)
    try {
      await http.patch(`/notificaciones/${id}`, { leida })
    } catch {
      actualizarUna(id, antes)
    }
  },

  async marcarTodasLeidas() {
    const antes = almacen.obtener()
    almacen.actualizar((prev) => prev.map((n) => (n.leida ? n : { ...n, leida: true })))
    try {
      await http.post('/notificaciones/leer-todas')
    } catch {
      almacen.actualizar(antes)
    }
  },

  // Al abrir la campana: revisa stock y lotes en ese momento
  revisarInventario: () => cargar(http.post('/notificaciones/revisar')),

  // Consulta ya y cada minuto mientras alguna pantalla lo use; devuelve cómo detenerlo
  iniciarMonitoreo() {
    if (monitores++ === 0) {
      cargar(http.get('/notificaciones'))
      intervalo = setInterval(() => cargar(http.get('/notificaciones')), INTERVALO_REVISION_MS)
    }
    return () => {
      if (--monitores === 0) {
        clearInterval(intervalo)
        intervalo = null
      }
    }
  },
}
