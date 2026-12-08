import { Producto } from '../../domain/productos/Producto.js'
import { validarNombreUnico, validarCategoria, validarComponentes } from './validacionesProducto.js'

export class CrearProducto {
  constructor({ productoRepository, categoriaRepository, insumoRepository }) {
    this.productoRepository = productoRepository
    this.categoriaRepository = categoriaRepository
    this.insumoRepository = insumoRepository
  }

  async execute(datosProducto) {
    // Todo producto nace sin stock: lo suben Producción y lo bajan Ventas
    const nuevoProducto = new Producto({ ...datosProducto, id: null, stock: 0 })

    await validarNombreUnico(this.productoRepository, nuevoProducto.nombre)
    await validarCategoria(this.categoriaRepository, nuevoProducto.idCategoria, true)
    await validarComponentes(this, nuevoProducto)

    return await this.productoRepository.guardar(nuevoProducto)
  }
}
