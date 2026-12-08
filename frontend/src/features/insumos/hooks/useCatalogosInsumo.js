import { useEffect, useState } from 'react'
import { fetchCatalogosInsumo } from '../services/insumosService'

// Categorías de insumos y unidades de stock desde el backend (para el formulario y los filtros).
// Mientras cargan (o si fallan) devuelve listas vacías.
export function useCatalogosInsumo() {
  const [catalogos, setCatalogos] = useState({ categorias: [], unidadesStock: [] })

  useEffect(() => {
    let vigente = true
    fetchCatalogosInsumo()
      .then((datos) => vigente && setCatalogos(datos))
      .catch(() => {}) // la lista de insumos ya avisa si el backend no responde
    return () => {
      vigente = false
    }
  }, [])

  return catalogos
}
