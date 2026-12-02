import { useState } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { pedidosService } from '../services/pedidosService'
import { calcularResumenFinanciero, motivosBloqueoOrden, textoEntrega } from '../utils/pedidosHelpers'

// Modal "Generar orden": planifica la producción según la entrega del pedido y crea la orden.
export function useGenerarOrden({ ordenDePedido, cambiarEstado, mostrarNotificacion }) {
  const [pedido, setPedido] = useState(null)
  const [ahora, setAhora] = useState(null)
  const [procesando, setProcesando] = useState(false)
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
  const sinTiempo = pedido ? ordenesService.productosSinTiempo(pedido.items ?? []) : []
  if (sinTiempo.length > 0) motivos.push(`Sin tiempo de producción registrado: ${sinTiempo.join(', ')}.`)

  const entrega = pedido ? textoEntrega(pedido) : null
  const plan = pedido && entrega ? ordenesService.planificar(pedido.items ?? [], entrega, ahora) : null

  const confirmar = async () => {
    if (orden || motivos.length > 0) return
    setProcesando(true)
    setError(null)
    try {
      // Primero el pedido: si no puede pasar a "en proceso", la orden no se crea.
      if (pedido.estado !== 'en proceso') {
        const cambio = await cambiarEstado(pedido.id, 'en proceso')
        if (!cambio.ok) {
          setError(cambio.error)
          return
        }
      }
      const res = ordenesService.crearDesdePedido({ idPedido: pedido.id, lineas: pedido.items, fechaEntrega: entrega })
      if (res.ok) {
        mostrarNotificacion('exito', 'Orden generada', `Se generó la orden ${res.orden.id} para el pedido ${pedido.id}`)
        setPedido(null)
      } else {
        setError(res.error)
      }
    } catch {
      setError('Ocurrió un error inesperado')
    } finally {
      setProcesando(false)
    }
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
