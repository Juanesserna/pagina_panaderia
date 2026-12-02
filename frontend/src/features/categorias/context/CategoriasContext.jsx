import { useMemo, useState } from 'react'
import { CategoriasContext } from './categoriasContextObject'
import { categorias as categoriasIniciales } from '../services/categorias.service'
import { COLOR_CATEGORIA_NUEVA } from '../constants/coloresCategoria'

// Id numérico consecutivo: 1, 2, 3... (en la base lo genera PostgreSQL)
const siguienteId = (categoriasExistentes) =>
  categoriasExistentes.reduce((maximo, categoria) => Math.max(maximo, categoria.id), 0) + 1

export function CategoriasProvider({ children }) {
  const [categorias, setCategorias] = useState(() =>
    categoriasIniciales.map((categoria) => ({ ...categoria }))
  )

  const crear = useMemo(
    () => (nuevaCategoria) => {
      setCategorias((prev) => {
        const categoria = {
          id: siguienteId(prev),
          color: COLOR_CATEGORIA_NUEVA,
          productosCount: 0,
          insumosCount: 0,
          ...nuevaCategoria,
          creada: new Date().toLocaleDateString('es-CO'),
        }
        return [categoria, ...prev]
      })
    },
    []
  )

  const editar = useMemo(
    () => (id, cambios) => {
      setCategorias((prev) =>
        prev.map((categoria) =>
          categoria.id === id ? { ...categoria, ...cambios } : categoria
        )
      )
    },
    []
  )

  const eliminar = useMemo(
    () => (id) => {
      setCategorias((prev) => prev.filter((categoria) => categoria.id !== id))
    },
    []
  )

  const value = useMemo(
    () => ({ categorias, crear, editar, eliminar }),
    [categorias, crear, editar, eliminar]
  )

  return (
    <CategoriasContext.Provider value={value}>{children}</CategoriasContext.Provider>
  )
}
