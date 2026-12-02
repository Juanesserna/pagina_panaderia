// Mock temporal — reemplazar cuando exista la API de categorías.

export const categorias = [
  {
    id: 1,
    nombre: 'Panadería',
    tipo: 'Ambos',
    productosCount: 12,
    insumosCount: 8,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1587912001191-0cd4f14fd89e?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 2,
    nombre: 'Repostería',
    tipo: 'Producto',
    productosCount: 8,
    insumosCount: 0,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 3,
    nombre: 'Snacks',
    tipo: 'Producto',
    productosCount: 6,
    insumosCount: 0,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1604413191066-4dd20bedf486?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 4,
    nombre: 'Café y bebidas',
    tipo: 'Insumo',
    productosCount: 0,
    insumosCount: 15,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1515823662972-da6a2e4d3002?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 5,
    nombre: 'Combos',
    tipo: 'Ambos',
    productosCount: 4,
    insumosCount: 2,
    estado: 'Inactiva',
    urlImagen: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 6,
    nombre: 'Temporada',
    tipo: 'Producto',
    productosCount: 3,
    insumosCount: 0,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 7,
    nombre: 'Sin gluten',
    tipo: 'Producto',
    productosCount: 2,
    insumosCount: 0,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1596665573177-92f93c2762a4?w=600&h=600&fit=crop&auto=format',
  },
  {
    id: 8,
    nombre: 'Empaques e insumos',
    tipo: 'Insumo',
    productosCount: 0,
    insumosCount: 20,
    estado: 'Activa',
    urlImagen: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=600&h=600&fit=crop&auto=format',
  },
]

export const categoriasService = {
  getAll: () => categorias,
  getActivas: () => categorias.filter((c) => c.estado === 'Activa').length,
  getInactivas: () => categorias.filter((c) => c.estado === 'Inactiva').length,
  updateCategoria(id, datosActualizados) {
    const index = categorias.findIndex((c) => c.id === id)
    if (index === -1) return null
    categorias[index] = { ...categorias[index], ...datosActualizados }
    return categorias[index]
  },
}

export default categoriasService
