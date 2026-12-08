import { useEffect, useState, useSyncExternalStore } from 'react'
import { ventasPanelService } from '../services/ventasPanelService'
import { esTransicionValida } from '../utils/ventasHelpers'

// Cada minuto se vuelve a pedir la lista: otras cajas también registran ventas.
const INTERVALO_RECARGA_MS = 60_000

// Ventas del panel (presenciales y de la página) y sus operaciones.
// Las operaciones devuelven { ok, error } con el mensaje del backend; si algo falla, la lista no cambia.
export function useVentas() {
  const ventas = useSyncExternalStore(ventasPanelService.suscribir, ventasPanelService.listar)
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState(null)

  useEffect(() => {
    let vigente = true
    const cargar = () =>
      ventasPanelService.cargar().then((res) => {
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

  // Anular exige la contraseña del administrador (la valida el backend, igual que el rol)
  const cambiarEstado = async (id, nuevoEstado, { password, motivo } = {}) => {
    const venta = ventas.find((v) => v.id === id)
    if (!venta) return { ok: false, error: 'La venta ya no existe' }
    if (!esTransicionValida(venta.estado, nuevoEstado)) {
      return { ok: false, error: `No se puede pasar de "${venta.estado}" a "${nuevoEstado}"` }
    }
    return ventasPanelService.cambiarEstado(id, { estado: nuevoEstado, password, motivo })
  }

  return { ventas, cargando, errorCarga, cambiarEstado }
}
