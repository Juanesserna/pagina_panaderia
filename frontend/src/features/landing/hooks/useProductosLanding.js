import { useState, useEffect } from 'react'
import { tiendaService } from '../services/tiendaService'

// Imagen y descripción por defecto cuando el producto no las tiene en la API
const IMG_POR_DEFECTO =
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&h=450&fit=crop&auto=format'
const DESCRIPCION_POR_DEFECTO = 'Horneado en Al Horno'

// Producto de la tienda → la forma que usan las tarjetas del landing
const aProductoLanding = (p) => ({
  id: p.id,
  name: p.nombre,
  category: p.categoria,
  price: Number(p.precio) || 0,
  img: p.imagen || IMG_POR_DEFECTO,
  description: DESCRIPCION_POR_DEFECTO,
})

// Hook de lectura de productos para el Landing y el Catálogo (consulta la API al montarse).
export function useProductosLanding() {
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelado = false

    tiendaService.obtenerProductos()
      .then((lista) => {
        if (!cancelado) setProductos(lista.map(aProductoLanding))
      })
      .catch((err) => {
        if (cancelado) return
        setError(err.message || 'Error al cargar los productos')
        setProductos([])
      })
      .finally(() => {
        if (!cancelado) setCargando(false)
      })

    return () => {
      cancelado = true
    }
  }, [])

  return { productos, cargando, error }
}
