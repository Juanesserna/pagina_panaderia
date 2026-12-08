import { useState, useEffect } from 'react'
import { productosApi } from '@features/productos/api/productosApi'

// Límite 50 (máximo permitido por el backend en paginación): se piden todas las páginas.
const LIMITE_ALTO = 50

// Imagen y descripción por defecto cuando el producto no las tiene en la API
const IMG_POR_DEFECTO =
  'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&h=450&fit=crop&auto=format'
const DESCRIPCION_POR_DEFECTO = 'Horneado en Al Horno'

// Solo se ofrecen al cliente los productos activos, vendibles y que se producen en la panadería
// (así quedan fuera los de reventa, como las gaseosas).
// Los de stock bajo siguen a la venta; los agotados e inactivos no.
const esDelCatalogo = (p) =>
  ['Activo', 'Stock bajo'].includes(p.estado) && p.esVendible !== false && p.requiereProduccion !== false

// Producto de la API → la forma que usan las tarjetas del landing
const aProductoLanding = (p) => ({
  id: p.id,
  name: p.nombre,
  category: p.categoria,
  price: Number(p.precio) || 0,
  img: p.imagen || IMG_POR_DEFECTO,
  description: p.descripcion || DESCRIPCION_POR_DEFECTO,
})

async function obtenerTodos() {
  const todos = []
  let pagina = 1
  let totalPaginas
  do {
    const respuesta = await productosApi.obtenerProductos({ esVendible: true, pagina, limite: LIMITE_ALTO })
    todos.push(...(respuesta.datos || []))
    totalPaginas = respuesta.totalPaginas || 1
    pagina += 1
  } while (pagina <= totalPaginas)
  return todos
}

// Hook de lectura de productos para el Landing y el Catálogo (consulta la API al montarse).
export function useProductosLanding() {
  const [productos, setProductos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelado = false

    obtenerTodos()
      .then((lista) => {
        if (!cancelado) setProductos(lista.filter(esDelCatalogo).map(aProductoLanding))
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
