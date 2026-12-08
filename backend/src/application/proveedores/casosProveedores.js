import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { claveNit, prepararProveedor } from '../../domain/proveedores/Proveedor.js'

// Casos de uso de Proveedores. El repositorio (memoria o Postgres) cumple:
//   listar() · buscarPorId(id) · buscarPorNit(digitos) · crear(datos) · actualizar(id, datos) · eliminar(id)
// y cada proveedor trae { id, nombre, nit, nombreContacto, telefono, email, direccion, activo, compras }.
export function crearCasosProveedores({ proveedorRepository: repo }) {
  const obtenerExistente = async (id) => {
    const proveedor = await repo.buscarPorId(id)
    if (!proveedor) throw new NotFoundError(`El proveedor ${id} no existe`)
    return proveedor
  }

  const validarNitLibre = async (nit, idActual = null) => {
    const otro = await repo.buscarPorNit(claveNit(nit))
    if (otro && otro.id !== idActual) {
      throw new ConflictError(`El NIT ${nit} ya está registrado para "${otro.nombre}"`)
    }
  }

  return {
    listar: () => repo.listar(),

    obtener: (id) => obtenerExistente(id),

    async crear(datos) {
      const proveedor = prepararProveedor(datos)
      await validarNitLibre(proveedor.nit)
      return repo.crear(proveedor)
    },

    async actualizar(id, cambios) {
      const actual = await obtenerExistente(id)
      const proveedor = prepararProveedor({ ...actual, ...cambios })
      await validarNitLibre(proveedor.nit, actual.id)
      return repo.actualizar(actual.id, proveedor)
    },

    async cambiarEstado(id, activo) {
      const actual = await obtenerExistente(id)
      return repo.actualizar(actual.id, { ...actual, activo })
    },

    async eliminar(id) {
      const actual = await obtenerExistente(id)
      if (actual.compras > 0) {
        throw new ConflictError(`"${actual.nombre}" tiene ${actual.compras} compra(s): desactívalo en lugar de eliminarlo`)
      }
      await repo.eliminar(actual.id)
    },
  }
}
