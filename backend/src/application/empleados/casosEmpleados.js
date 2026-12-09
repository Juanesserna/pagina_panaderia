import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { prepararEmpleado } from '../../domain/empleados/Empleado.js'

// Casos de uso de Empleados (solo el Gerente). El repositorio cumple:
//   listar() · buscarPorId(id) · buscarPorDocumento(tipo, numero) · crear(datos)
//   · actualizar(id, datos) · cambiarEstado(id, activo)
// Cada empleado: { id, nombre, tipoDocumento, numeroDocumento, telefono, activo, idUsuario }
// No se puede retirar al empleado de la propia sesión ni al último Gerente con acceso.
export function crearCasosEmpleados({ empleadoRepository: repo, usuarioRepository }) {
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
    async cambiarEstado(id, { activo }, idActor) {
      const actual = await obtener(id)
      if (actual.activo === activo) {
        throw new ConflictError(`${actual.nombre} ya está ${activo ? 'activo' : 'retirado'}. Recarga la lista.`)
      }
      const cuenta = !activo && usuarioRepository ? await usuarioRepository.buscarPorEmpleado(actual.id) : null
      if (cuenta && cuenta.id === Number(idActor)) throw new ConflictError('No puedes retirarte a ti mismo.')
      if (cuenta?.rol === 'Gerente' && cuenta.activo && cuenta.passwordHash && cuenta.rolActivo &&
        (await usuarioRepository.contarGerentesConAcceso()) <= 1) {
        throw new ConflictError('No puedes retirar al único Gerente con acceso.')
      }
      await repo.cambiarEstado(actual.id, activo)
      return repo.buscarPorId(actual.id)
    },
  }
}
