import { useEffect, useSyncExternalStore } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'

// Productos que se pueden incluir en una orden (activos, que se producen y con receta), con su ficha,
// tiempo por unidad y unidad de medida. Se vuelve a pedir cada vez que se abre Producción.
export function useCatalogoProductos() {
  const { catalogo } = ordenesService
  const datos = useSyncExternalStore(catalogo.suscribir, catalogo.obtener)

  useEffect(() => {
    catalogo.cargar()
  }, [catalogo])

  return {
    catalogo: datos.productos.map((p) => p.nombre),
    idsProductos: Object.fromEntries(datos.productos.map((p) => [p.nombre, p.id])),
    recetas: datos.recetas,
    tiempos: datos.tiempos,
    unidades: datos.unidades,
  }
}
