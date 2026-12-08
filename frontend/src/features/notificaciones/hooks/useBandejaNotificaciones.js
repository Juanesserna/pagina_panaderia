import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { obtenerPrivilegiosPanel } from '@features/auth/services/authService'
import { notificacionesService } from '../services/notificacionesService'
import { notificacionesVisibles, ordenarPorFecha } from '../utils/notificacionesHelpers'

// Notificaciones del panel (campana y página de historial). Mientras haya un componente usándolo,
// se revisan periódicamente el stock, los vencimientos y las órdenes de producción.
export function useBandejaNotificaciones() {
  const todas = useSyncExternalStore(notificacionesService.suscribir, notificacionesService.listar)
  // Cada rol ve solo las de sus módulos (sin privilegios conocidos = Gerente, ve todas)
  const privilegios = obtenerPrivilegiosPanel()
  const lista = useMemo(() => (privilegios ? notificacionesVisibles(todas, privilegios) : todas), [todas, privilegios])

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
