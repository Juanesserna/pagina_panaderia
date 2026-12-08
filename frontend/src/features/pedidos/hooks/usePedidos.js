import { useEffect, useState, useSyncExternalStore } from 'react'
import { pedidosService } from '../services/pedidosService'
import { esTransicionValida, motivoBloqueoPago, requierePagoMinimo } from '../utils/pedidosHelpers'

// TEMPORAL: hasta el login real (4.9) el panel trabaja como administrador; el backend exige ese rol
// para anular y generar órdenes.
export const USUARIO = { rol: 'admin' }

// Cada minuto se vuelve a pedir la lista: otras personas también registran pedidos.
const INTERVALO_RECARGA_MS = 60_000

// Pedidos y su cambio de estado. Devuelve { ok, error } con el mensaje del backend; si algo falla,
// el pedido conserva su estado. El backend revisa lo mismo (transición, pago mínimo, stock y contraseña).
export function usePedidos({ mostrarNotificacion }) {
  const pedidos = useSyncExternalStore(pedidosService.suscribir, pedidosService.obtener)
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState(null)

  useEffect(() => {
    let vigente = true
    const cargar = () =>
      pedidosService.cargar().then((res) => {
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

  const cambiarEstado = async (id, nuevoEstado, { motivo, password } = {}) => {
    const pedido = pedidos.find((p) => p.id === id)
    if (!pedido) return { ok: false, error: 'El pedido ya no existe' }
    if (!esTransicionValida(pedido.estado, nuevoEstado)) {
      return { ok: false, error: `No se puede pasar de "${pedido.estado}" a "${nuevoEstado}"` }
    }
    if (requierePagoMinimo(nuevoEstado)) {
      const bloqueo = motivoBloqueoPago(pedido)
      if (bloqueo) return { ok: false, error: bloqueo }
    }
    const res = await pedidosService.cambiarEstado(id, { estado: nuevoEstado, password, motivo })
    if (res.ok) mostrarNotificacion('exito', 'Estado actualizado', `El pedido ${id} ahora está "${nuevoEstado}"`)
    return res
  }

  return { pedidos, cargando, errorCarga, cambiarEstado }
}
