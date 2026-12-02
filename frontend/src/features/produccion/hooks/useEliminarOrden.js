import { useState } from 'react'

// Modal "Eliminar orden": pide la contraseña del administrador antes de eliminar.
export function useEliminarOrden({ eliminarOrden, mostrarNotificacion }) {
  const [ordenId, setOrdenId] = useState(null)
  const [password, setPassword] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState(null)

  const abrir = (id) => {
    setOrdenId(id)
    setPassword('')
    setError(null)
  }

  const cerrar = () => {
    if (procesando) return
    setOrdenId(null)
    setPassword('')
  }

  const confirmar = async () => {
    setProcesando(true)
    setError(null)
    try {
      const res = await eliminarOrden(ordenId, { password })
      if (res.ok) {
        mostrarNotificacion('exito', 'Orden eliminada', `La orden ${ordenId} fue eliminada`)
        setOrdenId(null)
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

  return { ordenId, password, setPassword, procesando, error, abrir, cerrar, confirmar }
}
