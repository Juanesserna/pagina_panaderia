import { useCallback, useEffect, useRef, useState } from 'react'

const DURACION_MS = 4000

const defaultTitulos = {
  exito: 'Operación exitosa',
  advertencia: 'Atención',
  error: 'Error en la operación',
  info: 'Información',
}

export function useNotificaciones({ deduplicar = false } = {}) {
  const [notificaciones, setNotificaciones] = useState([])
  const timersRef = useRef({})

  const cerrarNotificacion = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    delete timersRef.current[id]
    setNotificaciones(prev => prev.filter(notificacion => notificacion.id !== id))
  }, [])

  const mostrarNotificacion = useCallback((tipoOrObj, titulo, mensaje) => {
    let rawTipo = 'exito'
    let rawTitulo = ''
    let rawMensaje = ''

    if (typeof tipoOrObj === 'object' && tipoOrObj !== null) {
      rawTipo = tipoOrObj.tipo || tipoOrObj.severity || 'exito'
      rawTitulo = tipoOrObj.titulo || tipoOrObj.title || ''
      rawMensaje = tipoOrObj.mensaje || tipoOrObj.message || tipoOrObj.texto || ''
    } else if (mensaje === undefined) {
      // Llamado con 2 argumentos: mostrarNotificacion(tipo, mensaje)
      rawTipo = tipoOrObj || 'exito'
      rawTitulo = ''
      rawMensaje = titulo || ''
    } else {
      // Llamado con 3 argumentos: mostrarNotificacion(tipo, titulo, mensaje)
      rawTipo = tipoOrObj || 'exito'
      rawTitulo = titulo || ''
      rawMensaje = mensaje || ''
    }

    const mapaTipo = {
      success: 'exito',
      exito: 'exito',
      warning: 'advertencia',
      advertencia: 'advertencia',
      error: 'error',
      danger: 'error',
      info: 'info',
    }
    const tipo = mapaTipo[rawTipo] || 'exito'

    // Si no se proporcionó título explícito pero sí mensaje, asignar título predeterminado según el tipo
    const finalTitulo = rawTitulo || defaultTitulos[tipo] || 'Notificación'
    const finalMensaje = rawMensaje

    const id = deduplicar
      ? JSON.stringify([tipo, finalTitulo, finalMensaje])
      : Date.now() + '-' + Math.random().toString(36).slice(2)
    clearTimeout(timersRef.current[id])
    setNotificaciones(prev => [
      ...prev.filter(notificacion => notificacion.id !== id),
      { id, tipo, titulo: finalTitulo, mensaje: finalMensaje },
    ])
    timersRef.current[id] = setTimeout(() => cerrarNotificacion(id), DURACION_MS)
  }, [cerrarNotificacion, deduplicar])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      Object.values(timers).forEach(clearTimeout)
    }
  }, [])

  return { notificaciones, mostrarNotificacion, cerrarNotificacion }
}
