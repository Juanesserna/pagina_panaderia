import { NotFoundError } from '../../domain/shared/errors.js'
import { validarQueNoSeUsaComoComponente } from './validacionesProducto.js'

export class EliminarProducto {
  constructor({ productoRepository }) {
    this.productoRepository = productoRepository
  }

  // Si el producto ya tiene ventas, pedidos u órdenes de producción, el repositorio
  // responde con un conflicto (409): en ese caso se inactiva en lugar de eliminarlo
  async execute(id) {
    const existente = await this.productoRepository.buscarPorId(id)
    if (!existente) {
      throw new NotFoundError('Producto no encontrado')
    }
    await validarQueNoSeUsaComoComponente(this.productoRepository, existente)
    await this.productoRepository.eliminar(existente.id)
  }
}
