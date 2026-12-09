// Roles desde el backend (/api/roles). Las pantallas usan los ids de PRIVILEGIOS_POR_MODULO
// ("buscar", "crear"...); el backend usa el nombre de la acción ("Buscar", "Crear venta"...).
// Este archivo traduce entre los dos y guarda la última lista para las consultas síncronas.
import { http, ApiError } from '@shared/api/http'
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

// "Mis pedidos" es la vista del cliente con sus compras: solo la tiene el rol Cliente
const MODULO_CLIENTE = 'Mis pedidos'

export function privilegiosPermitidosRol(idRol, modulo) {
  if (!Object.hasOwn(PRIVILEGIOS_POR_MODULO, modulo)) return []
  const esCliente = Number(idRol) === CLIENTE_ROL_ID
  if (esCliente !== (modulo === MODULO_CLIENTE)) return []
  return PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id)
}

// El Gerente conserva todos los privilegios del panel.
export const PRIVILEGIOS_PROTEGIDOS_GERENTE = Object.fromEntries(
  MODULOS.filter(modulo => modulo !== MODULO_CLIENTE).map(modulo => [
    modulo,
    PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id),
  ])
)

// Última lista leída del backend
let roles = []

// --- Traducción entre la API y la pantalla -------------------------------------------------
const idAccion = (modulo, nombre) => PRIVILEGIOS_POR_MODULO[modulo]?.find(p => p.nombre === nombre)?.id
const nombreAccion = (modulo, id) => PRIVILEGIOS_POR_MODULO[modulo]?.find(p => p.id === id)?.nombre

function aPantalla(rol) {
  const privilegios = Object.fromEntries(
    MODULOS.filter(modulo => rol.permisos?.[modulo]?.length).map(modulo => [
      modulo,
      rol.permisos[modulo].map(nombre => idAccion(modulo, nombre)).filter(Boolean),
    ])
  )
  return {
    id: rol.id,
    nombre: rol.nombre,
    estado: rol.activo ? 'Activo' : 'Inactivo',
    sistema: Boolean(rol.sistema),
    privilegios,
    modulos: Object.keys(privilegios),
    usuariosAsignados: rol.usuariosAsignados,
    usuariosActivos: rol.usuariosActivos,
  }
}

const aPermisos = privilegios => Object.fromEntries(
  Object.entries(privilegios ?? {})
    .filter(([, ids]) => ids?.length)
    .map(([modulo, ids]) => [modulo, ids.map(id => nombreAccion(modulo, id)).filter(Boolean)])
)

// Los errores del backend (validación, conflicto) se muestran con su mensaje
async function llamar(operacion) {
  try {
    return await operacion()
  } catch (error) {
    if (error instanceof ApiError) throw new ErrorValidacionRol(error.message)
    throw error
  }
}

function guardarEnLista(rol) {
  roles = roles.some(r => r.id === rol.id) ? roles.map(r => (r.id === rol.id ? rol : r)) : [...roles, rol]
  return copiarRol(rol)
}

function copiarRol(rol) {
  return {
    ...rol,
    modulos: [...rol.modulos],
    privilegios: Object.fromEntries(Object.entries(rol.privilegios).map(([modulo, ids]) => [modulo, [...ids]])),
  }
}

// --- Reglas que la pantalla muestra antes de llamar al backend -----------------------------
export function esRolSistema(rol) {
  if (rol && typeof rol === 'object') {
    if (typeof rol.sistema === 'boolean') return rol.sistema
    rol = rol.id
  }
  return ROLES_SISTEMA_IDS.includes(Number(rol))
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

// Valida el nombre y evita duplicados con la lista cargada (el backend lo vuelve a revisar).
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
    rol.id !== Number(idExcluir) && normalizarNombreRol(rol.nombre) === limpio
  )
  if (duplicado) {
    return esRolSistema(duplicado)
      ? 'Este nombre está reservado para un rol predeterminado.'
      : 'Ya existe un rol con ese nombre.'
  }

  return ''
}

// --- API -----------------------------------------------------------------------------------
export async function fetchRoles() {
  const lista = await http.get('/roles')
  roles = lista.map(aPantalla)
  return roles.map(copiarRol)
}

export async function createRole({ nombre, privilegios }) {
  return llamar(async () =>
    guardarEnLista(aPantalla(await http.post('/roles', { nombre: normalizarNombreRol(nombre), permisos: aPermisos(privilegios) }))))
}

// Solo envía lo que cambió (el Gerente y los roles del sistema no cambian de nombre)
export async function updateRole(id, { nombre, privilegios }) {
  const anterior = getRolPorId(id)
  const cuerpo = {}
  if (nombre !== undefined && normalizarNombreRol(nombre) !== anterior?.nombre) cuerpo.nombre = normalizarNombreRol(nombre)
  if (privilegios !== undefined && Number(id) !== GERENTE_ID) cuerpo.permisos = aPermisos(privilegios)
  return llamar(async () => guardarEnLista(aPantalla(await http.put(`/roles/${id}`, cuerpo))))
}

export async function toggleEstadoRole(id, estadoAnterior) {
  return llamar(async () =>
    guardarEnLista(aPantalla(await http.patch(`/roles/${id}/estado`, { activo: estadoAnterior !== 'Activo' }))))
}

export async function deleteRole(id) {
  await llamar(() => http.delete(`/roles/${id}`))
  roles = roles.filter(rol => rol.id !== Number(id))
  return true
}

// Lecturas síncronas de la última lista (Usuarios las usa para mostrar el rol)
export function getRolPorId(id) {
  const rol = roles.find(item => item.id === Number(id))
  return rol ? { id: rol.id, nombre: rol.nombre, estado: rol.estado } : null
}

export function getPrivilegiosPorId(id) {
  const rol = roles.find(item => item.id === Number(id) && item.estado === 'Activo')
  return Object.fromEntries(Object.entries(rol?.privilegios ?? {}).map(([modulo, ids]) => [modulo, [...ids]]))
}

export function getPrivilegiosPorNombre(nombreRol) {
  return getPrivilegiosPorId(roles.find(rol => rol.nombre === nombreRol)?.id)
}
