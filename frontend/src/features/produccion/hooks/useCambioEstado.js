import { useState } from 'react'
import { esCantidadProducidaValida, esEstadoFinal } from '@features/produccion/utils/produccionHelpers'

// Modal "Cambiar estado". Sirve para avanzar un producto de la orden (item) o para cancelar
// la orden completa (item = null). Siempre pide confirmación antes de aplicar el cambio.
export function useCambioEstado({ cambiarEstadoProducto, cancelarOrden, mostrarNotificacion }) {
  const [orden, setOrden] = useState(null)
  const [item, setItem] = useState(null)
  const [estadoNuevo, setEstadoNuevo] = useState('')
  const [cantidadProducida, setCantidadProducida] = useState('')
  const [password, setPassword] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState(null)

  const abrir = (ordenSeleccionada, itemSeleccionado, estadoInicial) => {
    if (esEstadoFinal(ordenSeleccionada.estado)) return
    setOrden(ordenSeleccionada)
    setItem(itemSeleccionado)
    setEstadoNuevo(estadoInicial)
    setCantidadProducida('')
    setPassword('')
    setConfirmando(!itemSeleccionado)
    setError(null)
  }

  const abrirProducto = (ordenSeleccionada, itemSeleccionado) =>
    abrir(ordenSeleccionada, itemSeleccionado, itemSeleccionado.estadoActual)

  const abrirCancelacion = (ordenSeleccionada) => abrir(ordenSeleccionada, null, 'cancelado')

  const estadoActual = item ? item.estadoActual : orden?.estado
  const pideCantidad = Boolean(item) && estadoNuevo === 'completado'
  const puedeContinuar = estadoNuevo !== estadoActual && (!pideCantidad || esCantidadProducidaValida(cantidadProducida))

  const cerrar = () => {
    if (procesando) return
    setOrden(null)
    setPassword('')
  }

  const continuar = () => setConfirmando(true)

  // Al cancelar una orden no hay paso de selección al cual volver.
  const regresar = () => {
    if (!item) {
      cerrar()
      return
    }
    setConfirmando(false)
    setError(null)
  }

  // La orden de un pedido terminó con menos de lo pedido: el backend generó (o no pudo generar) otra
  const avisarOrdenAdicional = (adicional) => {
    if (!adicional) return
    const faltantes = adicional.items.map((i) => `${i.cantidad} × ${i.nombre}`).join(', ')
    if (adicional.id) {
      mostrarNotificacion('advertencia', 'Orden adicional generada', `Faltó producir ${faltantes}: se creó la orden ${adicional.id} para el pedido ${orden.ventaId}.`)
    } else {
      mostrarNotificacion('error', 'Falta producir parte del pedido', `Faltó ${faltantes}, pero no se pudo crear la orden adicional: ${adicional.error}`)
    }
  }

  const confirmar = async () => {
    setProcesando(true)
    setError(null)
    try {
      const res = item
        ? await cambiarEstadoProducto(orden.id, item.idProducto, estadoNuevo, pideCantidad ? Number(cantidadProducida) : null)
        : await cancelarOrden(orden.id, { password })
      if (res.ok) {
        const sujeto = item ? `${item.nombre} (${orden.id})` : `La orden ${orden.id}`
        mostrarNotificacion('exito', 'Estado actualizado', `${sujeto} pasó de "${estadoActual}" a "${estadoNuevo}"`)
        avisarOrdenAdicional(res.ordenAdicional)
        setOrden(null)
        setPassword('')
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
    orden,
    item,
    estadoActual,
    estadoNuevo,
    setEstadoNuevo,
    cantidadProducida,
    setCantidadProducida,
    password,
    setPassword,
    pideCantidad,
    puedeContinuar,
    confirmando,
    procesando,
    error,
    abrirProducto,
    abrirCancelacion,
    cerrar,
    continuar,
    regresar,
    confirmar,
  }
}
