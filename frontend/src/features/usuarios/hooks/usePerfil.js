import { useCallback, useRef, useState } from 'react'
import { useSesion } from '../../auth/services/authService'
import { updatePerfil } from '../services/perfilService'

// La cuenta de la sesión (la carga ProtectedRoute desde GET /auth/me) y la edición de Mi perfil
export default function usePerfil() {
  const { estado, usuario, error } = useSesion()
  const [submitting, setSubmitting] = useState(false)
  const enviando = useRef(false)

  const editarPerfil = useCallback(async data => {
    if (enviando.current) throw new Error('Ya existe una actualización en proceso.')
    enviando.current = true
    setSubmitting(true)
    try {
      return await updatePerfil(data)
    } finally {
      enviando.current = false
      setSubmitting(false)
    }
  }, [])

  return {
    usuario,
    loading: estado === 'cargando',
    error: estado === 'error' ? error : estado === 'sin-sesion' ? 'Inicia sesión en el panel para consultar tu perfil.' : null,
    submitting,
    editarPerfil,
  }
}
