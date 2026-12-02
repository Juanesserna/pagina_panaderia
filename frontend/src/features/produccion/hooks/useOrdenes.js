import { useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import {
  aplicarEstadoOrden,
  aplicarEstadoProducto,
  aplicarItems,
  asignarFechaEstado,
  conFechaPrevista,
  crearRegistroHistorial,
  errorSeguridad,
  esCantidadProducidaValida,
  esEstadoFinal,
  esTransicionValida,
  formatFecha,
  motivoNoEliminable,
  siguienteIdOrden,
} from '@features/produccion/utils/produccionHelpers'

const { tiempos: tiemposProduccion, usuario: usuarioAutenticado, actualizar: setOrdenes } = ordenesService

// Estado y operaciones (CRUD) de las órdenes de producción.
export function useOrdenes() {
  const ordenes = useSyncExternalStore(ordenesService.suscribir, ordenesService.obtener)

  const siguienteId = () => siguienteIdOrden(ordenes)

  const crearOrden = ({ id, fechaSolicitud, items }) => {
    const fecha = formatFecha(new Date())
    const nuevaOrden = {
      id,
      producto: 'Manual',
      items: asignarFechaEstado(items, fecha),
      fechaSolicitud,
      fechaFabricacion: '',
      estado: 'pendiente',
      historial: [crearRegistroHistorial('pendiente', fecha)],
      generadoPor: { nombre: usuarioAutenticado.nombre, documento: usuarioAutenticado.nit },
    }
    setOrdenes((prev) => [conFechaPrevista(nuevaOrden, tiemposProduccion), ...prev])
  }

  const actualizarItems = (id, items) => {
    const fecha = formatFecha(new Date())
    setOrdenes((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o
        if (esEstadoFinal(o.estado)) return o
        return conFechaPrevista(aplicarItems(o, items, fecha), tiemposProduccion)
      })
    )
  }

  // Devuelve { ok, error }: si el cambio no es válido, la orden y sus productos se conservan.
  const cambiarEstadoProducto = async (id, nombre, estado, cantidadProducida) => {
    const orden = ordenes.find((o) => o.id === id)
    const item = orden?.items.find((i) => i.nombre === nombre)
    if (!item) return { ok: false, error: 'La orden o el producto ya no existe' }
    if (esEstadoFinal(orden.estado)) return { ok: false, error: `La orden ya está en estado "${orden.estado}"` }
    if (!esTransicionValida(item, estado)) {
      return { ok: false, error: `No se puede pasar de "${item.estadoActual}" a "${estado}"` }
    }
    if (estado === 'completado' && !esCantidadProducidaValida(cantidadProducida)) {
      return { ok: false, error: 'La cantidad producida debe ser un entero igual o mayor a 0' }
    }

    const fecha = formatFecha(new Date())
    const producida = estado === 'completado' ? cantidadProducida : null
    setOrdenes((prev) => prev.map((o) => (o.id === id ? aplicarEstadoProducto(o, nombre, estado, producida, fecha) : o)))
    return { ok: true }
  }

  // Único cambio manual del estado de la orden; los demás se calculan desde sus productos.
  const cancelarOrden = async (id, { password } = {}) => {
    const orden = ordenes.find((o) => o.id === id)
    if (!orden) return { ok: false, error: 'La orden ya no existe' }
    if (esEstadoFinal(orden.estado)) return { ok: false, error: `La orden ya está en estado "${orden.estado}"` }
    const errorAcceso = errorSeguridad(usuarioAutenticado, password)
    if (errorAcceso) return { ok: false, error: errorAcceso }

    const fecha = formatFecha(new Date())
    setOrdenes((prev) => prev.map((o) => (o.id === id ? aplicarEstadoOrden(o, 'cancelado', fecha) : o)))
    return { ok: true }
  }

  // Devuelve { ok, error }: si alguna validación falla, la orden se conserva.
  const eliminarOrden = async (id, { password } = {}) => {
    const orden = ordenes.find((o) => o.id === id)
    if (!orden) return { ok: false, error: 'La orden ya no existe' }

    const motivo = motivoNoEliminable(orden)
    if (motivo) return { ok: false, error: motivo }
    const errorAcceso = errorSeguridad(usuarioAutenticado, password)
    if (errorAcceso) return { ok: false, error: errorAcceso }

    setOrdenes((prev) => prev.filter((o) => o.id !== id))
    return { ok: true }
  }

  return {
    ordenes,
    usuario: usuarioAutenticado,
    siguienteId,
    crearOrden,
    actualizarItems,
    cambiarEstadoProducto,
    cancelarOrden,
    eliminarOrden,
  }
}
