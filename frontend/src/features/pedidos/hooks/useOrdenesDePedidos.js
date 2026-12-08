import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'

// Devuelve una función que da la orden de producción activa de un pedido (o undefined).
// También carga el catálogo de Producción, que da los tiempos para planificar la entrega.
export function useOrdenesDePedidos() {
  const ordenes = useSyncExternalStore(ordenesService.suscribir, ordenesService.obtener)

  useEffect(() => {
    ordenesService.asegurarCargada()
    ordenesService.catalogo.cargar()
  }, [])

  return useCallback((idPedido) => ordenesService.ordenActivaDePedido(idPedido, ordenes), [ordenes])
}
