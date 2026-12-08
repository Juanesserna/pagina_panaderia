import { useState } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { pedidosService } from '../services/pedidosService'
import { calcularResumenFinanciero, motivosBloqueoOrden, textoEntrega } from '../utils/pedidosHelpers'

// Modal "Generar orden": muestra la planificación según la entrega del pedido. TEMPORAL (hasta 4.7): no crea la orden.
export function useGenerarOrden({ ordenDePedido }) {
  const [pedido, setPedido] = useState(null)
  const [ahora, setAhora] = useState(null)
  const procesando = false
  const [error, setError] = useState(null)

  const abrir = (item) => {
    setPedido(item)
    setAhora(Date.now())
    setError(null)
  }

  const cerrar = () => {
    if (!procesando) setPedido(null)
  }

  const orden = pedido ? ordenDePedido(pedido.id) : undefined
  const motivos = pedido ? motivosBloqueoOrden(pedido, pedidosService.obtenerUsuarioActual()) : []
  // TEMPORAL: Pedidos todavía no está en la base de datos; generar su orden se habilita con la fase 4.7.
  if (pedido) motivos.push('Generar la orden desde un pedido se habilitará cuando Pedidos se conecte a la base de datos. Por ahora crea la orden en Producción.')

  const entrega = pedido ? textoEntrega(pedido) : null
  const plan = pedido && entrega ? ordenesService.planificar(pedido.items ?? [], entrega, ahora) : null

  // Con los motivos de arriba siempre hay un bloqueo: la orden se crea en Producción hasta la fase 4.7.
  const confirmar = async () => {
    if (orden || motivos.length > 0) return
    setError('Generar la orden desde un pedido todavía no está disponible.')
  }

  return {
    pedido,
    orden,
    motivos,
    entrega,
    plan,
    tiempos: ordenesService.tiempos,
    resumen: calcularResumenFinanciero(pedido),
    procesando,
    error,
    abrir,
    cerrar,
    confirmar,
  }
}
