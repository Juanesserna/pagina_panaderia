import { NotFoundError } from '../../domain/shared/errors.js'

export class ObtenerProducto {
  constructor({ productoRepository }) {
    this.productoRepository = productoRepository
  }

  async execute(id) {
    const producto = await this.productoRepository.buscarPorId(id)
    if (!producto) throw new NotFoundError('Producto no encontrado')
    return producto
  }
}
