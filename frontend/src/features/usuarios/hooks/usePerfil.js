import { useCallback, useEffect, useRef, useState } from 'react'
import { getIdCuentaSesion, suscribirAuth } from '../../auth/services/authService'
import { getUsuarioActual, updatePerfil } from '../services/usuariosService'

export default function usePerfil(clave) {
  const [usuario, setUsuario] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const enviando = useRef(false)

  useEffect(() => {
    let solicitud = 0

    async function cargarPerfil() {
      const actual = ++solicitud
      const idSesion = getIdCuentaSesion()
      if (idSesion == null) {
        setUsuario(null)
        setError('Inicia sesión en el panel para consultar tu perfil.')
        setLoading(false)
        return
      }

      try {
        const data = await getUsuarioActual()
        if (actual !== solicitud || getIdCuentaSesion() !== idSesion) return
        setUsuario(data)
        setError(null)
      } catch (error) {
        if (actual !== solicitud) return
        setUsuario(null)
        setError(error.message || 'No se pudo cargar el perfil.')
      } finally {
        if (actual === solicitud) setLoading(false)
      }
    }

    cargarPerfil()
    const desuscribir = suscribirAuth(cargarPerfil)
    return () => {
      solicitud++
      desuscribir()
    }
  }, [clave])

  const editarPerfil = useCallback(async data => {
    if (enviando.current) throw new Error('Ya existe una actualización en proceso.')

    enviando.current = true
    setSubmitting(true)
    try {
      const actualizado = await updatePerfil(data)
      if (getIdCuentaSesion() === actualizado.id) setUsuario(actualizado)
      return actualizado
    } finally {
      enviando.current = false
      setSubmitting(false)
    }
  }, [])

  return { usuario, loading, error, submitting, editarPerfil }
}
