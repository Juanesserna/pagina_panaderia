import { claveNombreCategoria } from '../../domain/categorias/Categoria.js'

// Sin base de datos (tests o desarrollo sin DATABASE_URL). Mismas categorías que los
// scripts 04 y 05; los conteos de productos e insumos se guardan en cada categoría.
const SEMILLA = [
  ...['Harinas, almidones y derivados', 'Azúcares y dulces', 'Grasas y aceites', 'Huevos y lácteos',
    'Chocolate y cacao', 'Leudantes y aditivos', 'Esencias, extractos y colorantes', 'Especias y condimentos',
    'Frutas, frutos secos y verduras', 'Carnes y embutidos', 'Empaque'].map((nombre) => ({ nombre, tipo: 'insumo' })),
  ...['Repostería y pastelería', 'Panadería', 'Snacks'].map((nombre) => ({ nombre, tipo: 'producto' })),
]

export class CategoriaRepositoryInMemory {
  constructor(semilla = SEMILLA) {
    this.datos = semilla.map((c, i) => ({
      id: c.id ?? i + 1,
      nombre: c.nombre,
      tipo: c.tipo,
      activa: c.activa ?? true,
      urlImagen: c.urlImagen ?? null,
      productos: c.productos ?? 0,
      insumos: c.insumos ?? 0,
    }))
    this.siguienteId = Math.max(0, ...this.datos.map((c) => c.id)) + 1
  }

  async listar() {
    return [...this.datos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((c) => ({ ...c }))
  }

  async buscarPorId(id) {
    const c = this.datos.find((x) => x.id === Number(id))
    return c ? { ...c } : null
  }

  async buscarPorNombre(nombre) {
    const c = this.datos.find((x) => claveNombreCategoria(x.nombre) === claveNombreCategoria(nombre))
    return c ? { ...c } : null
  }

  async crear({ nombre, tipo, activa, urlImagen }) {
    const nueva = { id: this.siguienteId++, nombre, tipo, activa, urlImagen, productos: 0, insumos: 0 }
    this.datos.push(nueva)
    return { ...nueva }
  }

  async actualizar(id, { nombre, tipo, activa, urlImagen }) {
    const c = this.datos.find((x) => x.id === Number(id))
    Object.assign(c, { nombre, tipo, activa, urlImagen })
    return { ...c }
  }

  async eliminar(id) {
    this.datos = this.datos.filter((x) => x.id !== Number(id))
  }
}
