import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { claveNombreCategoria, prepararCategoria } from '../../domain/categorias/Categoria.js'

// Casos de uso de Categorías. El repositorio (memoria o Postgres) cumple:
//   listar() · buscarPorId(id) · buscarPorNombre(nombre) · crear(datos) · actualizar(id, datos) · eliminar(id)
// y cada categoría que devuelve trae { id, nombre, tipo, activa, urlImagen, productos, insumos }.
export function crearCasosCategorias({ categoriaRepository: repo }) {
  const obtenerExistente = async (id) => {
    const categoria = await repo.buscarPorId(id)
    if (!categoria) throw new NotFoundError(`La categoría ${id} no existe`)
    return categoria
  }

  const validarNombreLibre = async (nombre, idActual = null) => {
    const otra = await repo.buscarPorNombre(nombre)
    if (otra && otra.id !== idActual && claveNombreCategoria(otra.nombre) === claveNombreCategoria(nombre)) {
      throw new ConflictError(`Ya existe la categoría "${otra.nombre}"`)
    }
  }

  return {
    listar: () => repo.listar(),

    obtener: (id) => obtenerExistente(id),

    async crear(datos) {
      const categoria = prepararCategoria(datos)
      await validarNombreLibre(categoria.nombre)
      return repo.crear(categoria)
    },

    async actualizar(id, cambios) {
      const actual = await obtenerExistente(id)
      const categoria = prepararCategoria({
        nombre: cambios.nombre ?? actual.nombre,
        tipo: cambios.tipo ?? actual.tipo,
        urlImagen: cambios.urlImagen !== undefined ? cambios.urlImagen : actual.urlImagen,
        activa: cambios.activa ?? actual.activa,
      })
      await validarNombreLibre(categoria.nombre, actual.id)
      if (categoria.tipo === 'insumo' && actual.productos > 0) {
        throw new ConflictError(`"${actual.nombre}" tiene ${actual.productos} producto(s): no puede ser solo de insumos`)
      }
      if (categoria.tipo === 'producto' && actual.insumos > 0) {
        throw new ConflictError(`"${actual.nombre}" tiene ${actual.insumos} insumo(s): no puede ser solo de productos`)
      }
      return repo.actualizar(actual.id, categoria)
    },

    // Desactivar se permite aunque tenga elementos: los existentes no cambian, pero ya no
    // se ofrece para crear productos o insumos nuevos.
    async cambiarEstado(id, activa) {
      const actual = await obtenerExistente(id)
      return repo.actualizar(actual.id, { ...actual, activa })
    },

    async eliminar(id) {
      const actual = await obtenerExistente(id)
      if (actual.productos > 0 || actual.insumos > 0) {
        const partes = [
          actual.productos > 0 && `${actual.productos} producto(s)`,
          actual.insumos > 0 && `${actual.insumos} insumo(s)`,
        ].filter(Boolean)
        throw new ConflictError(`"${actual.nombre}" tiene ${partes.join(' y ')}: desactívala en lugar de eliminarla`)
      }
      await repo.eliminar(actual.id)
    },
  }
}
