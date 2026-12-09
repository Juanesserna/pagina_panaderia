import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import { ROL_GERENTE } from '../../domain/auth/permisos.js'

// Roles y sus permisos (tb_roles, tb_roles_permisos).
// Los 4 roles del sistema no se eliminan ni se desactivan, y no cambian de nombre. El Gerente tiene
// sus permisos fijos (todos menos "Mis pedidos"). "Mis pedidos" es solo del rol Cliente: los demás
// roles son de empleados. Al cambiar un rol, las sesiones se vuelven a leer (efecto inmediato).
export const ROLES_SISTEMA = Object.freeze(['Gerente', 'Panadero', 'Cliente', 'Vendedor'])
const ROL_CLIENTE = 'Cliente'
const MODULO_CLIENTE = 'Mis pedidos'
const MAX_NOMBRE = 40

const esSistema = (rol) => ROLES_SISTEMA.includes(rol.nombre)

function limpiarNombre(nombre) {
  const limpio = String(nombre ?? '').trim().replace(/\s+/g, ' ')
  if (!limpio) throw new ValidationError('Escribe el nombre del rol.', { campo: 'nombre' })
  if (limpio.length > MAX_NOMBRE) throw new ValidationError(`El nombre admite máximo ${MAX_NOMBRE} caracteres.`, { campo: 'nombre' })
  if (!/^[\p{L}\p{N} ]+$/u.test(limpio)) throw new ValidationError('El nombre solo admite letras, números y espacios.', { campo: 'nombre' })
  return limpio
}

export function crearCasosRoles({ usuarioRepository: repo, sesiones }) {
  const obtener = async (id) => {
    const rol = await repo.buscarRol(id)
    if (!rol) throw new NotFoundError(`El rol ${id} no existe`)
    return rol
  }

  const conSistema = (rol) => ({ ...rol, sistema: esSistema(rol) })

  // Solo acciones del catálogo, sin repetir; el rol Cliente solo "Mis pedidos" y los demás nunca "Mis pedidos"
  async function validarPermisos(permisos, nombreRol) {
    if (!permisos || typeof permisos !== 'object' || Array.isArray(permisos)) {
      throw new ValidationError('Los permisos no son válidos.', { campo: 'permisos' })
    }
    const catalogo = await repo.catalogoPermisos()
    const limpio = {}
    for (const [modulo, acciones] of Object.entries(permisos)) {
      if (!catalogo[modulo]) throw new ValidationError(`El módulo ${modulo} no existe.`, { campo: 'permisos' })
      if (!Array.isArray(acciones)) throw new ValidationError('Los permisos no son válidos.', { campo: 'permisos' })
      const unicas = [...new Set(acciones)]
      for (const a of unicas) {
        if (!catalogo[modulo].includes(a)) throw new ValidationError(`${modulo} no tiene la acción "${a}".`, { campo: 'permisos' })
      }
      if (unicas.length) limpio[modulo] = catalogo[modulo].filter((a) => unicas.includes(a))
    }
    if (Object.keys(limpio).length === 0) throw new ValidationError('Elige al menos un permiso.', { campo: 'permisos' })
    const esCliente = nombreRol === ROL_CLIENTE
    if (esCliente && Object.keys(limpio).some((m) => m !== MODULO_CLIENTE)) {
      throw new ValidationError('El rol Cliente solo puede tener permisos de "Mis pedidos".', { campo: 'permisos' })
    }
    if (!esCliente && limpio[MODULO_CLIENTE]) {
      throw new ValidationError('"Mis pedidos" es solo para el rol Cliente.', { campo: 'permisos' })
    }
    return limpio
  }

  const despues = async (id) => {
    sesiones.olvidarTodo()
    return conSistema(await repo.buscarRol(id))
  }

  return {
    catalogo: () => repo.catalogoPermisos(),

    listar: async () => (await repo.listarRoles()).map(conSistema),

    obtener: async (id) => conSistema(await obtener(id)),

    async crear({ nombre, permisos }) {
      const limpio = limpiarNombre(nombre)
      if (await repo.buscarRolPorNombre(limpio)) throw new ConflictError('Ya existe un rol con ese nombre.', { campo: 'nombre' })
      const id = await repo.crearRol({ nombre: limpio, permisos: await validarPermisos(permisos, limpio) })
      return despues(id)
    },

    async actualizar(id, { nombre, permisos }) {
      const rol = await obtener(id)
      const cambios = {}
      if (nombre !== undefined) {
        const limpio = limpiarNombre(nombre)
        if (limpio !== rol.nombre) {
          if (esSistema(rol)) throw new ConflictError('Los roles del sistema no cambian de nombre.', { campo: 'nombre' })
          const otro = await repo.buscarRolPorNombre(limpio)
          if (otro && otro.id !== rol.id) throw new ConflictError('Ya existe un rol con ese nombre.', { campo: 'nombre' })
          cambios.nombre = limpio
        }
      }
      if (permisos !== undefined) {
        if (rol.nombre === ROL_GERENTE) throw new ConflictError('Los permisos del Gerente no se pueden cambiar.', { campo: 'permisos' })
        cambios.permisos = await validarPermisos(permisos, rol.nombre)
      }
      if (Object.keys(cambios).length === 0) throw new ValidationError('No hay cambios para guardar.')
      await repo.actualizarRol(rol.id, cambios)
      return despues(rol.id)
    },

    async cambiarEstado(id, { activo }) {
      const rol = await obtener(id)
      if (esSistema(rol)) throw new ConflictError('Los roles del sistema deben permanecer activos.')
      if (rol.activo === activo) throw new ConflictError(`El rol ya está ${activo ? 'activo' : 'inactivo'}. Recarga la lista.`)
      if (!activo && rol.usuariosActivos > 0) {
        throw new ConflictError('El rol tiene usuarios activos. Cámbiales el rol o desactívalos primero.')
      }
      await repo.cambiarEstadoRol(rol.id, activo)
      return despues(rol.id)
    },

    async eliminar(id) {
      const rol = await obtener(id)
      if (esSistema(rol)) throw new ConflictError('Los roles del sistema no se pueden eliminar.')
      if (rol.usuariosAsignados > 0) throw new ConflictError('El rol tiene usuarios asignados. Cámbiales el rol primero.')
      await repo.eliminarRol(rol.id)
      sesiones.olvidarTodo()
    },
  }
}
