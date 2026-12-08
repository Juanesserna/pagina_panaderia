import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import {
  TIPOS_CATEGORIA_INSUMO,
  UNIDADES_STOCK,
  calcularStock,
  claveNombreInsumo,
  prepararInsumo,
} from '../../domain/insumos/Insumo.js'

// Casos de uso de Insumos. El repositorio (memoria o Postgres) cumple:
//   listar() · buscarPorId(id) · buscarPorNombre(nombre) · crear(datos) · actualizar(id, datos) · eliminar(id)
// y cada insumo trae { id, nombre, idCategoria, categoria, idUnidadMedida, unidad, stockMinimo, costoMaximo,
// activo, compras, recetas, lotes }. Aquí se le suma stockActual (calculado con los lotes).
export function crearCasosInsumos({ insumoRepository: repo, categoriaRepository, catalogoRepository }) {
  const conStock = (insumo) => insumo && { ...insumo, stockActual: calcularStock(insumo.lotes) }

  const obtenerExistente = async (id) => {
    const insumo = await repo.buscarPorId(id)
    if (!insumo) throw new NotFoundError(`El insumo ${id} no existe`)
    return insumo
  }

  const validarNombreLibre = async (nombre, idActual = null) => {
    const otro = await repo.buscarPorNombre(nombre)
    if (otro && otro.id !== idActual && claveNombreInsumo(otro.nombre) === claveNombreInsumo(nombre)) {
      throw new ConflictError(`Ya existe el insumo "${otro.nombre}"`)
    }
  }

  // La categoría debe ser de insumos; si se está asignando (nuevo o cambio), además activa
  const validarCategoria = async (idCategoria, asignando) => {
    const categoria = await categoriaRepository.buscarPorId(idCategoria)
    if (!categoria) throw new ValidationError(`La categoría ${idCategoria} no existe`)
    if (!TIPOS_CATEGORIA_INSUMO.includes(categoria.tipo)) {
      throw new ValidationError(`"${categoria.nombre}" es una categoría de productos, no de insumos`)
    }
    if (asignando && !categoria.activa) {
      throw new ValidationError(`La categoría "${categoria.nombre}" está inactiva`)
    }
  }

  const validarUnidad = async (idUnidadMedida) => {
    const unidad = (await catalogoRepository.unidades()).find((u) => u.id === idUnidadMedida)
    if (!unidad) throw new ValidationError(`La unidad ${idUnidadMedida} no existe`)
    if (!UNIDADES_STOCK.includes(unidad.abreviatura)) {
      throw new ValidationError(`El stock se maneja en ${UNIDADES_STOCK.join(', ')}; ${unidad.abreviatura} solo se usa en recetas`)
    }
  }

  return {
    listar: async () => (await repo.listar()).map(conStock),

    obtener: async (id) => conStock(await obtenerExistente(id)),

    async crear(datos) {
      const insumo = prepararInsumo(datos)
      await validarNombreLibre(insumo.nombre)
      await validarCategoria(insumo.idCategoria, true)
      await validarUnidad(insumo.idUnidadMedida)
      return conStock(await repo.crear(insumo))
    },

    async actualizar(id, cambios) {
      const actual = await obtenerExistente(id)
      const insumo = prepararInsumo({
        nombre: cambios.nombre ?? actual.nombre,
        idCategoria: cambios.idCategoria ?? actual.idCategoria,
        idUnidadMedida: cambios.idUnidadMedida ?? actual.idUnidadMedida,
        stockMinimo: cambios.stockMinimo ?? actual.stockMinimo,
        activo: cambios.activo ?? actual.activo,
      })
      await validarNombreLibre(insumo.nombre, actual.id)
      await validarCategoria(insumo.idCategoria, insumo.idCategoria !== actual.idCategoria)
      if (insumo.idUnidadMedida !== actual.idUnidadMedida) {
        if (actual.compras > 0 || actual.recetas > 0) {
          const motivo = actual.compras > 0 ? `${actual.compras} compra(s)` : `${actual.recetas} receta(s)`
          throw new ConflictError(`"${actual.nombre}" ya tiene ${motivo}: su unidad (${actual.unidad}) no se puede cambiar`)
        }
        await validarUnidad(insumo.idUnidadMedida)
      }
      return conStock(await repo.actualizar(actual.id, insumo))
    },

    async cambiarEstado(id, activo) {
      const actual = await obtenerExistente(id)
      return conStock(await repo.actualizar(actual.id, { ...actual, activo }))
    },

    async eliminar(id) {
      const actual = await obtenerExistente(id)
      if (actual.compras > 0 || actual.recetas > 0) {
        const partes = [
          actual.compras > 0 && `${actual.compras} compra(s)`,
          actual.recetas > 0 && `${actual.recetas} receta(s)`,
        ].filter(Boolean)
        throw new ConflictError(`"${actual.nombre}" tiene ${partes.join(' y ')}: desactívalo en lugar de eliminarlo`)
      }
      await repo.eliminar(actual.id)
    },
  }
}
