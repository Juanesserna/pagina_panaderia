import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { notificacionesService } from '../services/notificacionesService'
import { ordenarPorFecha } from '../utils/notificacionesHelpers'

// Notificaciones del panel (campana y página de historial). Mientras haya un componente usándolo,
// se revisan periódicamente el stock, los vencimientos y las órdenes de producción.
export function useBandejaNotificaciones() {
  const lista = useSyncExternalStore(notificacionesService.suscribir, notificacionesService.listar)

  useEffect(() => notificacionesService.iniciarMonitoreo(), [])

  const notificaciones = useMemo(() => ordenarPorFecha(lista), [lista])
  const noLeidas = useMemo(() => lista.filter((n) => !n.leida).length, [lista])

  return {
    notificaciones,
    noLeidas,
    marcarLeida: notificacionesService.marcarLeida,
    marcarTodasLeidas: notificacionesService.marcarTodasLeidas,
    revisar: notificacionesService.revisarInventario,
  }
}
