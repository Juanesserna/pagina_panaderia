import { useEffect, useState, useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { esEstadoFinal, esTransicionValida, motivoNoEliminable } from '@features/produccion/utils/produccionHelpers'

// TEMPORAL: hasta el login real (4.9) el panel trabaja como administrador; el backend exige ese rol
// para crear, editar, cambiar estados, cancelar y eliminar.
const USUARIO = { rol: 'admin' }

// Cada minuto se vuelve a pedir la lista: el backend genera solo las órdenes automáticas de cada franja.
const INTERVALO_RECARGA_MS = 60_000

// Órdenes de producción y sus operaciones. Todas devuelven { ok, error } con el mensaje del backend;
// si algo falla, la lista se conserva tal como estaba.
export function useOrdenes() {
  const ordenes = useSyncExternalStore(ordenesService.suscribir, ordenesService.obtener)
  const [cargando, setCargando] = useState(!ordenesService.cargada())
  const [errorCarga, setErrorCarga] = useState(null)

  useEffect(() => {
    let vigente = true
    const cargar = () =>
      ordenesService.cargar().then((res) => {
        if (!vigente) return
        setErrorCarga(res.ok ? null : res.error)
        setCargando(false)
      })
    cargar()
    const intervalo = setInterval(cargar, INTERVALO_RECARGA_MS)
    return () => {
      vigente = false
      clearInterval(intervalo)
    }
  }, [])

  const buscar = (id) => ordenes.find((o) => o.id === id)

  const crearOrden = ({ items }) => ordenesService.crear(items)

  const actualizarOrden = (id, { items }) => ordenesService.actualizar(id, items)

  const cambiarEstadoProducto = async (id, idProducto, estado, cantidadProducida) => {
    const orden = buscar(id)
    const item = orden?.items.find((i) => i.idProducto === idProducto)
    if (!item) return { ok: false, error: 'La orden o el producto ya no existe' }
    if (esEstadoFinal(orden.estado)) return { ok: false, error: `La orden ya está en estado "${orden.estado}"` }
    if (!esTransicionValida(item, estado)) {
      return { ok: false, error: `No se puede pasar de "${item.estadoActual}" a "${estado}"` }
    }
    return ordenesService.cambiarEstadoProducto(id, idProducto, estado, cantidadProducida)
  }

  // Único cambio manual del estado de la orden; los demás se calculan desde sus productos.
  const cancelarOrden = async (id, { password } = {}) => {
    if (!password?.trim()) return { ok: false, error: 'Ingresa tu contraseña de administrador' }
    return ordenesService.cancelar(id, password)
  }

  const eliminarOrden = async (id, { password } = {}) => {
    const orden = buscar(id)
    if (!orden) return { ok: false, error: 'La orden ya no existe' }
    const motivo = motivoNoEliminable(orden)
    if (motivo) return { ok: false, error: motivo }
    if (!password?.trim()) return { ok: false, error: 'Ingresa tu contraseña de administrador' }
    return ordenesService.eliminar(id, password)
  }

  return {
    ordenes,
    cargando,
    errorCarga,
    usuario: USUARIO,
    crearOrden,
    actualizarOrden,
    cambiarEstadoProducto,
    cancelarOrden,
    eliminarOrden,
  }
}
