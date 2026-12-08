// Servicio simulado. Las restricciones deberán replicarse en el backend.
export const ESTADOS = Object.freeze(['Activo', 'Inactivo'])
export const MAX_LONGITUD_NOMBRE_ROL = 40

export class ErrorValidacionRol extends Error {}

export const ROLES_SISTEMA_IDS = Object.freeze([1, 2, 3, 4])

export const MODULOS = Object.freeze([
  'Dashboard', 'Ventas', 'Pedidos', 'Producción', 'Insumos',
  'Compras', 'Proveedores', 'Categorías', 'Productos', 'Usuarios', 'Roles',
  'Clientes', 'Empleados', 'Notificaciones', 'Mis pedidos',
])

export const PRIVILEGIOS_POR_MODULO = {
  Dashboard: [
    { id: 'filtrar_fecha', nombre: 'Filtrar por fecha' },
    { id: 'exportar_reportes', nombre: 'Exportar reportes' },
  ],
  Ventas: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear venta' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'registrar_captura_pago', nombre: 'Registrar captura de pago' },
    { id: 'ver_comprobante', nombre: 'Ver comprobante' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
    { id: 'anular', nombre: 'Anular venta' },
  ],
  Pedidos: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear pedido' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'ver_abonos', nombre: 'Ver abonos' },
    { id: 'registrar_abonos', nombre: 'Registrar abonos' },
    { id: 'ver_comprobante', nombre: 'Ver comprobante' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
    { id: 'generar_orden', nombre: 'Generar orden de producción' },
  ],
  Producción: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Insumos: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Compras: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Proveedores: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Categorías: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Productos: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Usuarios: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Roles: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'eliminar', nombre: 'Eliminar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
  ],
  Clientes: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
  ],
  Empleados: [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'crear', nombre: 'Crear' },
    { id: 'editar', nombre: 'Editar' },
    { id: 'cambiar_estado', nombre: 'Cambiar estado' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'filtrar', nombre: 'Filtrar' },
  ],
  Notificaciones: [
    { id: 'ver_notificaciones', nombre: 'Ver notificaciones' },
  ],
  'Mis pedidos': [
    { id: 'buscar', nombre: 'Buscar' },
    { id: 'filtrar', nombre: 'Filtrar' },
    { id: 'ver_detalle', nombre: 'Ver detalle' },
    { id: 'ver_comprobante', nombre: 'Ver comprobante' },
    { id: 'subir_comprobante', nombre: 'Subir comprobante' },
  ],
}

Object.values(PRIVILEGIOS_POR_MODULO).forEach(acciones => {
  acciones.forEach(Object.freeze)
  Object.freeze(acciones)
})
Object.freeze(PRIVILEGIOS_POR_MODULO)

export const GERENTE_ID = 1
export const CLIENTE_ROL_ID = 3

// Módulos que no aplican al Gerente: "Mis pedidos" es la vista del cliente con sus compras
const MODULOS_SOLO_CLIENTE = ['Mis pedidos']

// El Gerente conserva todos los privilegios del panel.
export const PRIVILEGIOS_PROTEGIDOS_GERENTE = Object.fromEntries(
  MODULOS.filter(modulo => !MODULOS_SOLO_CLIENTE.includes(modulo)).map(modulo => [
    modulo,
    PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id),
  ])
)

const todosLosPrivilegios = modulos => Object.fromEntries(
  modulos.map(modulo => [
    modulo,
    PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id),
  ])
)

// Solo consulta: el Vendedor ve estos módulos sin crear, editar ni cambiar estados
const CONSULTA = ['buscar', 'filtrar', 'ver_detalle']

// Roles predeterminados del sistema (permisos validados con el cliente el 2026-12-08;
// los mismos que asigna 03_migracion_estructura.sql).
let roles = [
  {
    id: GERENTE_ID,
    nombre: 'Gerente',
    privilegios: todosLosPrivilegios(MODULOS.filter(modulo => !MODULOS_SOLO_CLIENTE.includes(modulo))),
  },
  {
    id: 2,
    nombre: 'Panadero',
    privilegios: {
      Producción: ['buscar', 'filtrar', 'ver_detalle', 'cambiar_estado'],
      Notificaciones: ['ver_notificaciones'],
    },
  },
  {
    id: CLIENTE_ROL_ID,
    nombre: 'Cliente',
    privilegios: todosLosPrivilegios(['Mis pedidos']),
  },
  {
    id: 4,
    nombre: 'Vendedor',
    privilegios: {
      Insumos: [...CONSULTA],
      Proveedores: [...CONSULTA],
      Compras: [...CONSULTA],
      Productos: [...CONSULTA],
      Producción: [...CONSULTA],
      Clientes: [...CONSULTA, 'crear', 'editar'],
      Pedidos: [...CONSULTA, 'ver_abonos', 'ver_comprobante'],
      // Todo Ventas menos anular (lo hace el Gerente con su contraseña)
      Ventas: ['buscar', 'crear', 'filtrar', 'registrar_captura_pago', 'ver_comprobante', 'cambiar_estado'],
      Notificaciones: ['ver_notificaciones'],
    },
  },
].map(rol => ({
  ...rol,
  modulos: Object.keys(rol.privilegios),
  estado: 'Activo',
}))

// El perfil Cliente conserva como límite su catálogo inicial mientras se define su alcance.
const privilegiosCliente = roles.find(rol => rol.id === CLIENTE_ROL_ID).privilegios

export function privilegiosPermitidosRol(idRol, modulo) {
  if (!Object.hasOwn(PRIVILEGIOS_POR_MODULO, modulo)) return []
  if (Number(idRol) === GERENTE_ID && MODULOS_SOLO_CLIENTE.includes(modulo)) return []
  const ids = PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id)
  return Number(idRol) === CLIENTE_ROL_ID ? ids.filter(id => privilegiosCliente[modulo]?.includes(id)) : ids
}

let nextId = 5
const mutaciones = new Set()

export const getNextRoleId = () => nextId

const delay = (ms = 400) =>
  new Promise(resolve => setTimeout(resolve, ms))

// Importación diferida: Usuarios ya depende de este servicio.
async function obtenerConsultaAsignaciones() {
  const { getAsignacionesRol } = await import(
    '../../usuarios/services/usuariosService.js'
  )

  return getAsignacionesRol
}

// Devuelve una copia del rol con sus asignaciones actuales.
function copiarRol(rol) {

  return {
    ...rol,
    modulos: [...rol.modulos],
    privilegios: Object.fromEntries(
      Object.entries(rol.privilegios).map(([modulo, ids]) => [
        modulo,
        [...ids],
      ])
    ),
  }
}

export function esRolSistema(rol) {
  const id = typeof rol === 'object' ? rol?.id : rol

  return ROLES_SISTEMA_IDS.includes(normalizarIdRol(id))
}

function conAsignaciones(rol, consultar) {
  let conteo
  try {
    conteo = consultar(rol.id)
  } catch {
    conteo = null
  }
  const { total, activos } = conteo ?? {}
  const asignaciones = { usuariosAsignados: total, usuariosActivos: activos }
  return asignacionesConfirmadas(asignaciones)
    ? { ...rol, ...asignaciones }
    : { ...rol, usuariosAsignados: null, usuariosActivos: null }
}

function asignacionesConfirmadas({ usuariosAsignados, usuariosActivos }) {
  return Number.isSafeInteger(usuariosAsignados) &&
    Number.isSafeInteger(usuariosActivos) &&
    usuariosActivos >= 0 &&
    usuariosAsignados >= usuariosActivos
}

export function motivoBloqueoEliminar(rol) {
  if (!rol) return 'El rol no existe.'
  if (esRolSistema(rol)) return 'Los roles predeterminados no se pueden eliminar.'
  if (!asignacionesConfirmadas(rol)) return 'No se pudieron confirmar las asignaciones del rol.'
  return rol.usuariosAsignados > 0 ? 'El rol tiene usuarios asignados.' : ''
}

export function motivoBloqueoDesactivar(rol) {
  if (!rol) return 'El rol no existe.'
  if (esRolSistema(rol)) return 'Los roles predeterminados deben permanecer activos.'
  if (!asignacionesConfirmadas(rol)) return 'No se pudieron confirmar las asignaciones del rol.'
  return rol.usuariosActivos > 0 ? 'El rol tiene usuarios activos asignados.' : ''
}

export function esEliminable(rol) {
  return !motivoBloqueoEliminar(rol)
}

export function esDesactivable(rol) {
  return !motivoBloqueoDesactivar(rol)
}

export function admiteNombreRol(nombre) {
  return typeof nombre === 'string' && !/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ ]/u.test(nombre.normalize('NFC'))
}

export function normalizarNombreRol(nombre) {
  const limpio = String(nombre ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-CO')

  return limpio
    ? limpio.charAt(0).toLocaleUpperCase('es-CO') + limpio.slice(1)
    : ''
}

// Valida el nombre y evita registros duplicados.
export function validarNombreRol(nombre, idExcluir = null) {
  const limpio = admiteNombreRol(nombre) ? normalizarNombreRol(nombre) : ''

  if (
    limpio.length < 3 ||
    limpio.length > MAX_LONGITUD_NOMBRE_ROL ||
    (limpio.match(/\p{L}/gu) ?? []).length < 3
  ) {
    return `El nombre debe tener entre 3 y ${MAX_LONGITUD_NOMBRE_ROL} caracteres y contener al menos 3 letras. Solo se permiten letras del alfabeto español y espacios.`
  }

  // Detecta patrones extremos; la estructura de una palabra no determina su significado.
  const palabras = limpio.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(' ')
  const patronInvalido = palabras.some(palabra =>
    /[b-df-hj-np-tv-z]{6}/.test(palabra) ||
    /([a-z])\1{3,}/.test(palabra) ||
    /([a-z]{2,4})\1{2,}/.test(palabra) ||
    (palabra.length >= 20 && new Set(palabra).size <= 4)
  )
  if (patronInvalido) return 'Ingresa un nombre de rol válido y descriptivo.'

  const duplicado = roles.find(rol =>
    rol.id !== normalizarIdRol(idExcluir) && normalizarNombreRol(rol.nombre) === limpio
  )
  if (duplicado) {
    return esRolSistema(duplicado)
      ? 'Este nombre está reservado para un rol predeterminado.'
      : 'Ya existe un rol con ese nombre.'
  }

  return ''
}

// Centraliza las validaciones de creación y edición.
function validarDatos(data, anterior) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ErrorValidacionRol('Los datos del rol no son válidos.')
  }
  if (Object.hasOwn(data, 'id') || Object.hasOwn(data, 'id_rol')) {
    throw new ErrorValidacionRol('El identificador del rol es inmutable.')
  }

  const nombreIngresado = Object.hasOwn(data, 'nombre') ? data.nombre : anterior?.nombre
  const nombre = admiteNombreRol(nombreIngresado) ? normalizarNombreRol(nombreIngresado) : ''
  if (Object.hasOwn(data, 'estado')) throw new ErrorValidacionRol('Cambia el estado desde el listado de roles.')
  const estado = anterior?.estado ?? 'Activo'
  if (esRolSistema(anterior) && nombre !== anterior.nombre) {
    throw new ErrorValidacionRol('El nombre de los roles predeterminados no se puede modificar.')
  }

  const error = validarNombreRol(nombreIngresado, anterior?.id)
  if (error) throw new ErrorValidacionRol(error)

  const entrada = Object.hasOwn(data, 'privilegios') ? data.privilegios : anterior?.privilegios ?? {}
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    throw new ErrorValidacionRol('La selección de privilegios no es válida.')
  }

  for (const [modulo, ids] of Object.entries(entrada)) {
    if (!MODULOS.includes(modulo) || !Array.isArray(ids)) {
      throw new ErrorValidacionRol('La selección contiene un módulo desconocido o inválido.')
    }
    const permitidos = privilegiosPermitidosRol(anterior?.id, modulo)
    if (ids.some(id => !permitidos.includes(id))) {
      throw new ErrorValidacionRol('La selección contiene privilegios inexistentes o incompatibles con el rol.')
    }
  }

  const privilegios = Object.fromEntries(
    MODULOS.map(modulo => [
      modulo,
      privilegiosPermitidosRol(anterior?.id, modulo).filter(id => Object.hasOwn(entrada, modulo) && entrada[modulo].includes(id)),
    ]).filter(([, ids]) => ids.length > 0)
  )
  const modulos = Object.keys(privilegios)
  if (Object.hasOwn(data, 'modulos')) {
    const declarados = data.modulos
    if (!Array.isArray(declarados) || declarados.length !== modulos.length || new Set(declarados).size !== declarados.length ||
      declarados.some(modulo => !modulos.includes(modulo))) {
      throw new ErrorValidacionRol('Los módulos deben coincidir con los privilegios seleccionados.')
    }
  }

  if (!modulos.length) {
    throw new ErrorValidacionRol(
      'Selecciona al menos un privilegio en algún módulo.'
    )
  }

  return { nombre, estado, modulos, privilegios }
}

function normalizarIdRol(id) {
  const valor = typeof id === 'string' ? Number(id) : id
  if (!Number.isSafeInteger(valor) || valor <= 0) return null
  return typeof id !== 'string' || String(valor) === id ? valor : null
}

function buscarRol(id) {
  const rol = roles.find(item => item.id === normalizarIdRol(id))

  if (!rol) throw new ErrorValidacionRol('El rol no existe.')

  return rol
}

async function conMutacion(id, operacion) {
  const idRol = normalizarIdRol(id)
  if (idRol == null) throw new ErrorValidacionRol('El identificador del rol no es válido.')
  if (mutaciones.has(idRol)) throw new ErrorValidacionRol('Ya hay una operación en curso para este rol.')

  mutaciones.add(idRol)
  try {
    return await operacion(idRol)
  } finally {
    mutaciones.delete(idRol)
  }
}

// Consulta todos los roles.
export async function fetchRoles() {
  await delay()

  const consultar = await obtenerConsultaAsignaciones()

  return roles.map(rol => copiarRol(conAsignaciones(rol, consultar)))
}

// Crea un rol personalizado.
export async function createRole(data) {
  await delay(600)

  const consultar = await obtenerConsultaAsignaciones()

  const nuevo = {
    ...validarDatos(data, null),
    id: nextId++,
  }

  roles = [...roles, nuevo]

  return copiarRol(conAsignaciones(nuevo, consultar))
}

// Actualiza un rol respetando sus restricciones.
export async function updateRole(id, data) {
  return conMutacion(id, async idRol => {
    await delay(600)

    const consultar = await obtenerConsultaAsignaciones()
    const anterior = buscarRol(idRol)

    if (anterior.id === GERENTE_ID) {
      throw new ErrorValidacionRol('El rol Gerente no se puede modificar.')
    }

    const datos = validarDatos(data, anterior)
    if (datos.nombre === anterior.nombre && datos.estado === anterior.estado &&
      JSON.stringify(datos.privilegios) === JSON.stringify(anterior.privilegios)) {
      throw new ErrorValidacionRol('No hay cambios para guardar.')
    }

    const actualizado = { ...anterior, ...datos }

    roles = roles.map(rol =>
      rol.id === anterior.id ? actualizado : rol
    )

    return copiarRol(conAsignaciones(actualizado, consultar))
  })
}

// Cambia el estado de un rol respetando sus asignaciones.
export async function toggleEstadoRole(id, estadoAnterior) {
  return conMutacion(id, async idRol => {
    await delay()

    const consultar = await obtenerConsultaAsignaciones()
    const rol = buscarRol(idRol)

    if (estadoAnterior !== undefined && estadoAnterior !== rol.estado) {
      throw new ErrorValidacionRol('El estado del rol cambió. Consulta el listado antes de reintentar.')
    }
    const asignaciones = conAsignaciones(rol, consultar)
    if (esRolSistema(rol) || rol.estado === 'Activo') {
      const motivo = motivoBloqueoDesactivar(asignaciones)
      if (motivo) throw new ErrorValidacionRol(motivo)
    }

    const actualizado = {
      ...rol,
      estado: rol.estado === 'Activo' ? 'Inactivo' : 'Activo',
    }

    roles = roles.map(item =>
      item.id === rol.id ? actualizado : item
    )

    return copiarRol({ ...asignaciones, ...actualizado })
  })
}

// Elimina únicamente roles personalizados sin usuarios asociados.
export async function deleteRole(id) {
  return conMutacion(id, async idRol => {
    await delay(600)

    const consultar = await obtenerConsultaAsignaciones()
    const rol = buscarRol(idRol)

    const motivo = motivoBloqueoEliminar(conAsignaciones(rol, consultar))
    if (motivo) throw new ErrorValidacionRol(motivo)

    roles = roles.filter(item => item.id !== rol.id)

    return true
  })
}

// Lectura síncrona del estado actual para validar una asignación antes de guardarla.
export function getRolPorId(id) {
  const rol = roles.find(item => item.id === normalizarIdRol(id))
  return rol ? { id: rol.id, nombre: rol.nombre, estado: rol.estado } : null
}

// Consulta los privilegios mediante el identificador del rol.
export function getPrivilegiosPorId(id) {
  const rol = roles.find(
    item => item.id === normalizarIdRol(id) && item.estado === 'Activo'
  )

  return Object.fromEntries(
    Object.entries(rol?.privilegios ?? {}).map(
      ([modulo, ids]) => [modulo, [...ids]]
    )
  )
}

// Se conserva para compatibilidad con el módulo de Usuarios.
export function getPrivilegiosPorNombre(nombreRol) {
  return getPrivilegiosPorId(
    roles.find(rol => rol.nombre === nombreRol)?.id
  )
}
