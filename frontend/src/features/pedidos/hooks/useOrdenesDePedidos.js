import { useCallback, useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'

// Devuelve una función que da la orden de producción activa de un pedido (o undefined).
export function useOrdenesDePedidos() {
  const ordenes = useSyncExternalStore(ordenesService.suscribir, ordenesService.obtener)
  return useCallback((idPedido) => ordenesService.ordenActivaDePedido(idPedido, ordenes), [ordenes])
}
