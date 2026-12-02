// Puerta de acceso a las órdenes de producción, compartida con Pedidos.
// HOY: almacén en memoria con datos de ejemplo. MAÑANA: API.
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import {
  conFechaPrevista,
  crearItem,
  crearRegistroHistorial,
  formatFecha,
  planificarEntrega,
  siguienteIdOrden,
} from '@features/produccion/utils/produccionHelpers'
import {
  initialOrdenes,
  tiemposProduccion,
  unidadesProducto,
  usuarioAutenticado,
} from '@features/produccion/mocks/produccionMockData'

const almacen = crearAlmacen(initialOrdenes.map((o) => conFechaPrevista(o, tiemposProduccion)))

// Líneas de un pedido ({ nombre, cantidad }) como productos de una orden, sumando los repetidos.
const itemsDesdePedido = (lineas, fecha = '') => {
  const cantidades = new Map()
  for (const { nombre, cantidad } of lineas) cantidades.set(nombre, (cantidades.get(nombre) ?? 0) + cantidad)
  return [...cantidades].map(([nombre, cantidadSolicitada]) => ({
    ...crearItem(nombre, unidadesProducto[nombre]),
    cantidadSolicitada,
    fechaEstado: fecha,
  }))
}

// Una orden cancelada libera al pedido: se puede generar otra.
const ordenActivaDePedido = (idPedido, ordenes = almacen.obtener()) =>
  ordenes.find((o) => o.ventaId === String(idPedido) && o.estado !== 'cancelado')

export const ordenesService = {
  ...almacen,
  tiempos: tiemposProduccion,
  usuario: usuarioAutenticado,
  ordenActivaDePedido,

  productosSinTiempo: (lineas) => lineas.map((l) => l.nombre).filter((nombre) => !tiemposProduccion[nombre]),

  // { items, minutos, inicio, fin, minutosFaltantes } para cumplir con la entrega ("DD/MM/YYYY HH:mm").
  planificar: (lineas, fechaEntrega, ahora = Date.now()) => {
    const items = itemsDesdePedido(lineas)
    // Las fechas no guardan segundos: se planifica desde el minuto en curso.
    const desde = Math.floor(ahora / 60000) * 60000
    return { items, ...planificarEntrega(items, tiemposProduccion, fechaEntrega, desde) }
  },

  // Devuelve { ok, orden, error }.
  crearDesdePedido: ({ idPedido, lineas, fechaEntrega }) => {
    const activa = ordenActivaDePedido(idPedido)
    if (activa) return { ok: false, error: `El pedido ya tiene la orden ${activa.id}` }

    const fecha = formatFecha(new Date())
    const orden = conFechaPrevista(
      {
        id: siguienteIdOrden(almacen.obtener()),
        producto: 'Manual',
        items: itemsDesdePedido(lineas, fecha),
        fechaSolicitud: fecha,
        fechaFabricacion: '',
        fechaEntrega,
        estado: 'pendiente',
        historial: [crearRegistroHistorial('pendiente', fecha)],
        generadoPor: { nombre: usuarioAutenticado.nombre, documento: usuarioAutenticado.nit },
        ventaId: String(idPedido),
      },
      tiemposProduccion
    )
    almacen.actualizar((prev) => [orden, ...prev])
    return { ok: true, orden }
  },
}
