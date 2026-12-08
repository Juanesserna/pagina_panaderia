import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { prepararEmpleado } from '../../domain/empleados/Empleado.js'

// Casos de uso de Empleados (solo el Gerente). El repositorio cumple:
//   listar() · buscarPorId(id) · buscarPorDocumento(tipo, numero) · crear(datos)
//   · actualizar(id, datos) · cambiarEstado(id, activo)
// Cada empleado: { id, nombre, tipoDocumento, numeroDocumento, telefono, activo, idUsuario }
// TEMPORAL (4.9): con el login real, no dejar retirar al último Gerente ni a la sesión actual.
export function crearCasosEmpleados({ empleadoRepository: repo }) {
  const obtener = async (id) => {
    const empleado = await repo.buscarPorId(id)
    if (!empleado) throw new NotFoundError(`El empleado ${id} no existe`)
    return empleado
  }

  const exigirDocumentoLibre = async ({ tipoDocumento, numeroDocumento }, idPropio = null) => {
    const existente = await repo.buscarPorDocumento(tipoDocumento, numeroDocumento)
    if (existente && existente.id !== idPropio) {
      throw new ConflictError(`Ya existe el empleado ${tipoDocumento} ${numeroDocumento}: ${existente.nombre}.`, { campo: 'numeroDocumento' })
    }
  }

  return {
    listar: () => repo.listar(),

    obtener,

    async crear(datos) {
      const empleado = prepararEmpleado(datos)
      await exigirDocumentoLibre(empleado)
      return repo.buscarPorId(await repo.crear(empleado))
    },

    async actualizar(id, datos) {
      const actual = await obtener(id)
      const empleado = prepararEmpleado(datos)
      await exigirDocumentoLibre(empleado, actual.id)
      await repo.actualizar(actual.id, empleado)
      return repo.buscarPorId(actual.id)
    },

    // activo false = retirado. Pedir el estado que ya tiene es un conflicto: alguien lo cambió antes.
    async cambiarEstado(id, { activo }) {
      const actual = await obtener(id)
      if (actual.activo === activo) {
        throw new ConflictError(`${actual.nombre} ya está ${activo ? 'activo' : 'retirado'}. Recarga la lista.`)
      }
      await repo.cambiarEstado(actual.id, activo)
      return repo.buscarPorId(actual.id)
    },
  }
}
