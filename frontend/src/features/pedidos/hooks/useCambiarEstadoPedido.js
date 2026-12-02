import { useState } from 'react'

// cambiarEstadoFn(id, estado, { motivo, password }) devuelve { ok, error }.
export function useCambiarEstadoPedido(cambiarEstadoFn) {
  const [pedido, setPedido] = useState(null)
  const [estadoSeleccionado, setEstadoSeleccionado] = useState(null)
  const [pasoConfirmacion, setPasoConfirmacion] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)

  const limpiar = () => {
    setPasoConfirmacion(false)
    setPassword('')
    setError(null)
  }

  const abrir = (item) => {
    setPedido(item)
    setEstadoSeleccionado(item?.estado ?? null)
    limpiar()
  }

  const cerrar = () => {
    setPedido(null)
    setEstadoSeleccionado(null)
    limpiar()
  }

  // Paso 1: Solicitar confirmación visual
  const solicitarConfirmacion = () => {
    if (estadoSeleccionado && estadoSeleccionado !== pedido?.estado) {
      setPasoConfirmacion(true)
    }
  }

  const regresarASeleccion = () => limpiar()

  // Paso 2: Ejecutar. Si falla, se muestra el error y el pedido conserva su estado.
  const confirmar = async () => {
    if (!pedido || !estadoSeleccionado || estadoSeleccionado === pedido.estado) return

    setProcesando(true)
    setError(null)
    try {
      const res = await cambiarEstadoFn(pedido.id, estadoSeleccionado, { password })
      if (res.ok) cerrar()
      else setError(res.error)
    } catch {
      setError('Ocurrió un error inesperado')
    } finally {
      setProcesando(false)
    }
  }

  return {
    abierto: Boolean(pedido),
    pedido,
    estadoSeleccionado,
    setEstadoSeleccionado,
    pasoConfirmacion,
    solicitarConfirmacion,
    regresarASeleccion,
    password,
    setPassword,
    error,
    procesando,
    abrir,
    cerrar,
    confirmar,
  }
}
