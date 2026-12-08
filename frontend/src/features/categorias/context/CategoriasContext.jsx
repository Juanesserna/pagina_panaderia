import { useCallback, useEffect, useMemo, useState } from 'react'
import { CategoriasContext } from './categoriasContextObject'
import { categoriasApi } from '../api/categoriasApi'

// Categorías desde el backend. Cada acción guarda en la base y, si sale bien, actualiza la lista;
// si falla, lanza el error (ApiError con un mensaje para el usuario) y la lista no cambia.
export function CategoriasProvider({ children }) {
  const [categorias, setCategorias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  const recargar = useCallback(async () => {
    setCargando(true)
    try {
      setCategorias(await categoriasApi.listar())
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    let vigente = true
    categoriasApi
      .listar()
      .then((lista) => vigente && (setCategorias(lista), setError(null)))
      .catch((err) => vigente && setError(err.message))
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [])

  const reemplazar = (actualizada) =>
    setCategorias((prev) => prev.map((c) => (c.id === actualizada.id ? actualizada : c)))

  const crear = useCallback(async (nueva) => {
    const creada = await categoriasApi.crear(nueva)
    setCategorias((prev) => [creada, ...prev])
    return creada
  }, [])

  const editar = useCallback(async (id, cambios) => {
    const actualizada = await categoriasApi.editar(id, cambios)
    reemplazar(actualizada)
    return actualizada
  }, [])

  const cambiarEstado = useCallback(async (id, estado) => {
    const actualizada = await categoriasApi.cambiarEstado(id, estado)
    reemplazar(actualizada)
    return actualizada
  }, [])

  const eliminar = useCallback(async (id) => {
    await categoriasApi.eliminar(id)
    setCategorias((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const value = useMemo(
    () => ({ categorias, cargando, error, recargar, crear, editar, cambiarEstado, eliminar }),
    [categorias, cargando, error, recargar, crear, editar, cambiarEstado, eliminar]
  )

  return <CategoriasContext.Provider value={value}>{children}</CategoriasContext.Provider>
}
