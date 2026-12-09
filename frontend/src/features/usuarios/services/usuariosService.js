// Cuentas de usuario desde el backend (/api/usuarios).
// Una cuenta guarda correo, rol y estado; los datos personales son del empleado (o cliente) vinculado.
// Desde el panel solo se crean cuentas de empleados: quedan "Pendiente" hasta que la persona abre su
// enlace de invitación y crea su contraseña. Los clientes se registran en la tienda (fase 4.9c).
//   API:      { id, email, idRol, rol, rolActivo, estado: 'Activo'|'Inactivo'|'Pendiente', tipoPerfil,
//               idPerfil, nombre, tipoDocumento, documento, telefono, perfilActivo }
//   Pantalla: { id, email, id_rol, rol, estadoRol, estado, tipoPerfil, id_empleado, id_cliente, empleado,
//               cliente, nombre, tipoDocumento, documento, telefono, errorPerfil, bloqueoPerfil }
import { http, ApiError } from '@shared/api/http'
import {
  getPrivilegiosPorId,
  getRolPorId,
  GERENTE_ID,
  CLIENTE_ROL_ID,
  MODULOS as MODULOS_ROLES,
} from '../../roles/services/rolesService'
import { normalizarCorreo, validarCampo } from '../../auth/utils/authValidations.js'
import { getIdCuentaSesion, cargarSesion } from '../../auth/services/authService.js'

export class ErrorUsuario extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

export const ESTADOS = ['Activo', 'Inactivo', 'Pendiente']
export const MODULOS = MODULOS_ROLES

// Campo del formulario según el campo que nombra el backend
const CAMPO_FORMULARIO = { email: 'email', idRol: 'id_rol', idEmpleado: 'idPerfil' }

// Última lista leída (para validar correos repetidos y la regla del último Gerente)
let usuarios = []

function aPantalla(u) {
  const perfil = u.tipoPerfil
    ? { id: u.idPerfil, nombre: u.nombre, tipoDocumento: u.tipoDocumento, documento: u.documento, telefono: u.telefono,
        estado: u.perfilActivo === false ? 'Inactivo' : 'Activo' }
    : null
  const esCliente = u.tipoPerfil === 'Cliente'
  return {
    id: u.id,
    email: u.email,
    id_rol: u.idRol,
    rol: u.rol ?? 'Sin rol',
    estadoRol: u.rolActivo ? 'Activo' : 'Inactivo',
    estado: u.estado,
    tipoPerfil: u.tipoPerfil,
    cliente: esCliente ? perfil : null,
    empleado: !esCliente ? perfil : null,
    id_cliente: esCliente ? u.idPerfil : null,
    id_empleado: !esCliente ? u.idPerfil ?? null : null,
    nombre: u.nombre ?? null,
    tipoDocumento: u.tipoDocumento ?? null,
    documento: u.documento ?? null,
    telefono: u.telefono ?? null,
    errorPerfil: perfil ? '' : 'Esta cuenta no tiene un perfil asociado.',
    bloqueoPerfil: u.perfilActivo === false
      ? (esCliente ? 'El cliente vinculado está inactivo.' : 'El empleado vinculado está retirado.')
      : '',
  }
}

function guardarEnLista(usuario) {
  usuarios = usuarios.some(u => u.id === usuario.id)
    ? usuarios.map(u => (u.id === usuario.id ? usuario : u))
    : [...usuarios, usuario]
  return usuario
}

// Errores del backend → ErrorUsuario (con el campo, para marcarlo en el formulario)
async function llamar(operacion) {
  try {
    return await operacion()
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    const campo = error.details?.campo ?? (Array.isArray(error.details) ? error.details[0]?.campo : undefined)
    throw new ErrorUsuario(error.message, CAMPO_FORMULARIO[campo])
  }
}

// Si la cuenta editada es la de la sesión, la sesión vuelve a leer sus datos
function refrescarSesionSi(id) {
  if (id === getIdCuentaSesion()) cargarSesion()
}

// --- Reglas que la pantalla muestra antes de llamar al backend -----------------------------

// Los clientes reciben únicamente el rol Cliente; los empleados, cualquier otro rol.
export function esRolCompatible(idRol, tipoPerfil) {
  const id = getRolPorId(idRol)?.id
  if (id == null) return false
  if (tipoPerfil === 'Cliente') return id === CLIENTE_ROL_ID
  if (tipoPerfil === 'Empleado') return id !== CLIENTE_ROL_ID
  return false
}

export function normalizarEmail(email) {
  return normalizarCorreo(String(email ?? ''))
}

export function validarEmailUsuario(email, idExcluir = null) {
  const mensaje = validarCampo('email', { email })
  if (mensaje) return mensaje
  const normalizado = normalizarEmail(email)
  const repetido = usuarios.some(u => u.id !== Number(idExcluir) && normalizarEmail(u.email) === normalizado)
  return repetido ? 'Ya existe una cuenta registrada con ese correo.' : ''
}

const gerenteConAcceso = u =>
  u?.id_rol === GERENTE_ID && u.estado === 'Activo' && u.estadoRol === 'Activo' && !u.bloqueoPerfil

// La cuenta es el último Gerente con acceso
export function esUnicoGerente(usuario) {
  if (!gerenteConAcceso(usuario)) return false
  const gerentes = usuarios.filter(gerenteConAcceso)
  return gerentes.length === 1 && gerentes[0].id === usuario.id
}

export const esCuentaSesion = usuario => usuario?.id != null && usuario.id === getIdCuentaSesion()

export function motivoBloqueoEstadoUsuario(usuario) {
  if (!usuario) return ''
  if (usuario.estado === 'Pendiente') {
    return 'La cuenta está pendiente: se activa cuando la persona abre su invitación y crea su contraseña.'
  }
  if (usuario.estado === 'Activo') {
    if (esCuentaSesion(usuario)) return 'No puedes desactivar tu propia cuenta.'
    if (esUnicoGerente(usuario)) return 'No puedes desactivar al único Gerente con acceso.'
    return ''
  }
  if (usuario.estadoRol !== 'Activo') return 'Su rol está inactivo. Asígnale otro rol primero.'
  if (usuario.errorPerfil || usuario.bloqueoPerfil) return usuario.errorPerfil || usuario.bloqueoPerfil
  return ''
}

// Empleados: no se puede retirar a uno mismo (el backend también protege al último Gerente)
export function motivoBloqueoBajaEmpleado(empleado) {
  if (empleado.estado !== 'Activo' || empleado.id_usuario == null) return ''
  return empleado.id_usuario === getIdCuentaSesion() ? 'No puedes retirar tu propio perfil laboral.' : ''
}

// Módulos y acciones que da el rol de la cuenta
export function getModulosVisibles(usuario) {
  if (usuario?.estado !== 'Activo' || usuario.errorPerfil || usuario.bloqueoPerfil) return []
  const privilegios = getPrivilegiosPorId(usuario.id_rol)
  return MODULOS.filter(modulo => privilegios[modulo]?.length > 0).map(modulo => ({
    nombre: modulo,
    acciones: [...privilegios[modulo]],
    esExtra: false,
  }))
}

// --- API -----------------------------------------------------------------------------------
export async function fetchUsuarios() {
  usuarios = (await http.get('/usuarios')).map(aPantalla)
  return [...usuarios]
}

// Cuenta vinculada a un empleado o cliente (detalle en Empleados y Clientes)
export async function fetchCuenta(id) {
  return aPantalla(await http.get(`/usuarios/${id}`))
}

// Perfiles que pueden recibir una cuenta: empleados activos sin cuenta
export async function fetchPerfilesDisponibles() {
  const empleados = await http.get('/usuarios/empleados-disponibles')
  return {
    clientes: [],
    empleados: empleados.map(e => ({
      id: e.id, nombre: e.nombre, tipoDocumento: e.tipoDocumento, documento: e.numeroDocumento, telefono: e.telefono,
    })),
  }
}

// → { usuario, enlace, correoEnviado }: el enlace de invitación solo llega aquí y al reenviarla
export async function createUsuario({ email, id_rol, id_empleado }) {
  return llamar(async () => {
    const { usuario, enlace, correoEnviado } = await http.post('/usuarios', {
      idEmpleado: Number(id_empleado), email: normalizarEmail(email), idRol: Number(id_rol),
    })
    return { usuario: guardarEnLista(aPantalla(usuario)), enlace, correoEnviado }
  })
}

// Nuevo enlace de invitación (el anterior deja de servir) → { enlace, correoEnviado }
export async function reenviarInvitacion(id) {
  return llamar(() => http.post(`/usuarios/${id}/invitacion`))
}

// Solo envía lo que cambió
export async function updateUsuario(id, { email, id_rol }) {
  const anterior = usuarios.find(u => u.id === Number(id))
  const cuerpo = {}
  if (email !== undefined && normalizarEmail(email) !== normalizarEmail(anterior?.email)) cuerpo.email = normalizarEmail(email)
  if (id_rol !== undefined && Number(id_rol) !== anterior?.id_rol) cuerpo.idRol = Number(id_rol)
  return llamar(async () => {
    const actualizado = guardarEnLista(aPantalla(await http.put(`/usuarios/${id}`, cuerpo)))
    refrescarSesionSi(actualizado.id)
    return actualizado
  })
}

export async function toggleEstadoUsuario(id, estadoAnterior) {
  return llamar(async () =>
    guardarEnLista(aPantalla(await http.patch(`/usuarios/${id}/estado`, { activo: estadoAnterior !== 'Activo' }))))
}

// Reutiliza las reglas de contraseña del registro (Mi perfil)
export function erroresCambioPassword({ actual, nueva, confirmar }) {
  const errorNueva = validarCampo('password', { password: nueva }, 'register')
  return {
    actual: validarCampo('password', { password: actual }, 'login'),
    nueva: errorNueva || (actual === nueva ? 'La nueva contraseña debe ser diferente a la actual.' : ''),
    confirmar: validarCampo('confirmPassword', { confirmPassword: confirmar, password: nueva }, 'register'),
  }
}
