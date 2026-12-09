import { useState, useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { pedidosService } from '../services/pedidosService'
import { calcularResumenFinanciero, faltantesDelPedido, motivosBloqueoOrden, textoEntrega } from '../utils/pedidosHelpers'

// Modal "Generar orden": planifica con los productos del pedido que se fabrican y crea la orden en el backend.
// Los que no se fabrican (o no tienen receta) se informan como omitidos. Si la producción no alcanza
// a terminar antes de la entrega, avisa pero deja generarla.
// Si el pedido ya tuvo órdenes completadas, solo se planifica lo que falta por producir (igual que el backend);
// mientras tenga una orden abierta, no se puede generar otra.
export function useGenerarOrden({ mostrarNotificacion, puedeGenerar }) {
  const [pedido, setPedido] = useState(null)
  const [ahora, setAhora] = useState(null)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState(null)
  const { recetas } = useSyncExternalStore(ordenesService.catalogo.suscribir, ordenesService.catalogo.obtener)

  const abrir = (item) => {
    setPedido(item)
    setAhora(Date.now())
    setError(null)
  }

  const cerrar = () => {
    if (!procesando) setPedido(null)
  }

  const ordenes = useSyncExternalStore(ordenesService.suscribir, ordenesService.obtener)
  const previas = pedido ? ordenesService.ordenesDePedido(pedido.id, ordenes) : []
  const orden = previas.find((o) => o.estado !== 'completado')
  const completadas = previas.filter((o) => o.estado === 'completado')
  const items = pedido?.items ?? []
  const fabricables = faltantesDelPedido(items.filter((i) => recetas[i.nombre]?.length), completadas)
  const omitidos = items.filter((i) => !recetas[i.nombre]?.length)

  const motivos = pedido ? motivosBloqueoOrden(pedido, puedeGenerar) : []
  if (pedido && completadas.length > 0 && fabricables.length === 0) {
    motivos.push('Ya se produjo todo lo del pedido.')
  } else if (pedido && items.length > 0 && fabricables.length === 0) {
    motivos.push('Ningún producto del pedido se fabrica en la panadería (o no tiene receta).')
  }

  const entrega = pedido ? textoEntrega(pedido) : null
  const plan = entrega && fabricables.length ? ordenesService.planificar(fabricables, entrega, ahora) : null

  const confirmar = async () => {
    if (!pedido || orden || motivos.length > 0 || procesando) return
    setProcesando(true)
    setError(null)
    const res = await pedidosService.generarOrden(pedido.id)
    setProcesando(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    const sinOrden = res.omitidos?.length ? ` Sin orden (no se fabrican): ${res.omitidos.map((o) => o.nombre).join(', ')}.` : ''
    mostrarNotificacion('exito', 'Orden generada', `Orden ${res.orden.id} para el pedido ${pedido.id}.${sinOrden}`)
    setPedido(null)
  }

  return {
    pedido,
    orden,
    motivos,
    entrega,
    plan,
    omitidos,
    tiempos: ordenesService.tiempos,
    resumen: calcularResumenFinanciero(pedido),
    completadas,
    procesando,
    error,
    abrir,
    cerrar,
    confirmar,
  }
}
