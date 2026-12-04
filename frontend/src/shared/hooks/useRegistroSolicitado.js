import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Abre el detalle de un registro cuando se llega a la página con
 * navigate(ruta, { state: { abrirId } }) — por ejemplo, desde una notificación.
 *
 * registros: lista donde buscarlo por id (si aún está vacía, espera a que cargue)
 * obtener:   (opcional) (id) => Promise<registro> cuando no está en la lista (ej: listas paginadas)
 * abrir:     (registro) => void — abre el modal de detalle del módulo
 *
 * Después de abrirlo limpia el state para que no se vuelva a abrir al recargar o volver.
 */
export function useRegistroSolicitado({ registros = [], obtener, abrir }) {
  const { state, pathname } = useLocation()
  const navigate = useNavigate()
  const abrirId = state?.abrirId
  const abrirRef = useRef(abrir)

  useEffect(() => {
    abrirRef.current = abrir
  })

  useEffect(() => {
    if (abrirId == null) return undefined
    const enLista = registros.find((r) => String(r.id) === String(abrirId))
    if (!enLista && !obtener) return undefined // todavía no cargan los registros

    let cancelado = false
    Promise.resolve(enLista ?? obtener(abrirId))
      .then((registro) => {
        if (cancelado || !registro) return
        abrirRef.current(registro)
        navigate(pathname, { replace: true, state: null })
      })
      .catch(() => {})
    return () => {
      cancelado = true
    }
  }, [abrirId, registros, obtener, navigate, pathname])
}
