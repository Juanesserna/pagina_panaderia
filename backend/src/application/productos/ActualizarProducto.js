import { NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import { Producto } from '../../domain/productos/Producto.js'
import {
  validarNombreUnico, validarCategoria, validarComponentes, validarQueNoSeInactivaEnUso,
} from './validacionesProducto.js'

// El stock actual no se edita aquí (D8) y el tipo no se puede cambiar (RN-06)
const CAMPOS_EDITABLES = [
  'nombre', 'idCategoria', 'precio', 'esVendible', 'stockMinimo',
  'cantMinimaProduccion', 'cantMaximaProduccion', 'estado', 'receta', 'imagen',
  'unidadMedida', 'requiereProduccion', 'tiempoProduccion', 'produccionAutomatica', 'horariosProduccion',
]

export class ActualizarProducto {
  constructor({ productoRepository, categoriaRepository, insumoRepository }) {
    this.productoRepository = productoRepository
    this.categoriaRepository = categoriaRepository
    this.insumoRepository = insumoRepository
  }

  async execute(id, datosProducto) {
    const existente = await this.productoRepository.buscarPorId(id)
    if (!existente) {
      throw new NotFoundError('Producto no encontrado')
    }

    if (datosProducto.tipo !== undefined && datosProducto.tipo !== existente.tipo) {
      throw new ValidationError('El tipo del producto no puede modificarse una vez creado.')
    }

    const cambios = {}
    for (const campo of CAMPOS_EDITABLES) {
      if (datosProducto[campo] !== undefined) cambios[campo] = datosProducto[campo]
    }

    // El constructor valida todo; si algo falla, el producto original queda intacto
    const candidato = new Producto({ ...existente, ...cambios })

    if (cambios.nombre !== undefined) {
      await validarNombreUnico(this.productoRepository, candidato.nombre, existente.id)
    }
    await validarCategoria(this.categoriaRepository, candidato.idCategoria, candidato.idCategoria !== existente.idCategoria)
    if (candidato.estado === 'INACTIVO' && existente.estado !== 'INACTIVO') {
      await validarQueNoSeInactivaEnUso(this.productoRepository, existente)
    }
    // La receta solo se revisa y se reescribe si viene en la petición
    const cambiaReceta = cambios.receta !== undefined
    if (cambiaReceta) await validarComponentes(this, candidato, existente)

    return await this.productoRepository.actualizar(candidato, { receta: cambiaReceta })
  }
}
