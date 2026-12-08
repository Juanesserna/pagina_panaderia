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
