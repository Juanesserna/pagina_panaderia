// Servicio simulado: todavía no hay backend conectado.
// Los usuarios almacenan credenciales, estado y rol.
// Los datos personales pertenecen a Clientes y Empleados.

import {
  getPrivilegiosPorId,
  getRolPorId,
  GERENTE_ID,
  CLIENTE_ROL_ID,
  MODULOS as MODULOS_ROLES,
} from '../../roles/services/rolesService'

import { normalizarCorreo, validarCampo } from '../../auth/utils/authValidations.js'
import { getIdCuentaSesion, getRevisionSesion, ID_SESION_SIMULADA, notificarCambioSesion } from '../../auth/services/authService.js'

import {
  fetchClientes,
  tieneCuentaCliente,
  getClientePorCuenta,
  esClienteGenerico,
  vincularUsuarioCliente,
} from '../../clientes/services/clientesService'

import {
  fetchEmpleados,
  getEmpleadoPorCuenta,
  tieneCuentaEmpleado,
  vincularUsuarioEmpleado,
  actualizarTelefonoEmpleado,
  validarTelefonoEmpleado,
} from '../../empleados/services/empleadosService'

const operacionesCuenta = new Set()

export class ErrorUsuario extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

export const ROLES = ['Gerente', 'Panadero', 'Cliente', 'Vendedor']
export const ESTADOS = ['Activo', 'Inactivo']
export const MODULOS = MODULOS_ROLES

// Datos ficticios basados en tb_usuarios.
let usuarios = [
  {
    id: 1,
    email: 'ana@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 1,
  },
  {
    id: 2,
    email: 'juan@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 2,
  },
  {
    id: 3,
    email: 'andres@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 3,
  },
  {
    id: 4,
    email: 'maria@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 4,
  },
  {
    id: 5,
    email: 'carlos@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 3,
  },
  {
    id: 6,
    email: 'valentina@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Activo',
    id_rol: 3,
  },
  {
    id: 7,
    email: 'daniel@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Inactivo',
    id_rol: 3,
  },
  {
    id: 8,
    email: 'isabella@alhorno.mx',
    passwordhash: 'SIMULADO',
    estado: 'Inactivo',
    id_rol: 3,
  },
]

let nextId = Math.max(...usuarios.map((usuario) => usuario.id)) + 1

const delay = (ms = 500) =>
  new Promise((resolve) => setTimeout(resolve, ms))

// Consulta las asignaciones actuales de un rol.
export function getAsignacionesRol(idRol) {
  const asignados = usuarios.filter(
    (usuario) => Number(usuario.id_rol) === Number(idRol)
  )

  const activos = asignados.filter(
    (usuario) => usuario.estado === 'Activo'
  ).length

  return {
    total: asignados.length,
    activos,
    inactivos: asignados.length - activos,
  }
}

// Los clientes reciben únicamente el rol Cliente.
// Los empleados reciben roles internos y personalizados.
export function esRolCompatible(idRol, tipoPerfil) {
  const id = getRolPorId(idRol)?.id
  if (id == null) return false

  if (tipoPerfil === 'Cliente') return id === CLIENTE_ROL_ID
  if (tipoPerfil === 'Empleado') return id !== CLIENTE_ROL_ID

  return false
}

function normalizarId(id) {
  const numero = typeof id === 'string' ? Number(id) : id
  if (!Number.isSafeInteger(numero) || numero <= 0) return null
  return typeof id !== 'string' || String(numero) === id ? numero : null
}

function buscarUsuario(id) {
  return usuarios.find(usuario => usuario.id === normalizarId(id)) ?? null
}

async function conOperacionCuenta(id, operar) {
  const idCuenta = normalizarId(id)
  if (idCuenta == null) throw new ErrorUsuario('El identificador del usuario no es válido.')
  if (operacionesCuenta.has(idCuenta)) throw new ErrorUsuario('Ya hay una operación en curso para esta cuenta.')
  operacionesCuenta.add(idCuenta)
  try {
    return await operar(idCuenta)
  } finally {
    operacionesCuenta.delete(idCuenta)
  }
}

export function validarEmailUsuario(email, idExcluir = null) {
  const mensaje = validarCampo('email', { email })
  if (mensaje) return mensaje
  return correoUsuarioDuplicado(email, idExcluir) ? 'Ya existe una cuenta registrada con ese correo.' : ''
}

export function normalizarEmail(email) {
  return normalizarCorreo(String(email ?? ''))
}

export function correoUsuarioDuplicado(email, idExcluir = null) {
  const normalizado = normalizarEmail(email)
  return usuarios.some(usuario =>
    usuario.id !== Number(idExcluir) && normalizarEmail(usuario.email) === normalizado
  )
}

function validarCamposCuenta(data, esCreacion = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new ErrorUsuario('Los datos del usuario no son válidos.')
  }

  const campos = esCreacion
    ? ['email', 'id_rol', 'id_cliente', 'id_empleado']
    : ['email', 'id_rol']
  if (Object.keys(data).some(campo => !campos.includes(campo))) {
    throw new ErrorUsuario('La solicitud incluye campos protegidos o desconocidos.')
  }
}

function validarUsuario(data, idExcluir = null) {
  const email = normalizarEmail(data.email)
  const errorEmail = validarEmailUsuario(email, idExcluir)
  if (errorEmail) throw new ErrorUsuario(errorEmail, 'email')
  const rol = getRolPorId(data.id_rol)
  if (!rol) throw new ErrorUsuario('Selecciona un rol válido.', 'id_rol')
  const existente = buscarUsuario(idExcluir)
  const usuario = { email, estado: existente?.estado ?? 'Activo', id_rol: rol.id }
  const conservaRolActual = existente?.id_rol === usuario.id_rol

  // Un rol inactivo solo puede conservarse en una cuenta inactiva.
  if (rol.estado !== 'Activo') {
    if (!conservaRolActual) {
      throw new ErrorUsuario('No puedes asignar un rol que se encuentra inactivo.', 'id_rol')
    }

    if (usuario.estado === 'Activo') {
      throw new ErrorUsuario('No puedes activar esta cuenta mientras su rol esté inactivo.', 'estado')
    }
  }

  return usuario
}

// Consulta los perfiles relacionados.
async function obtenerDatosRelacionados() {
  const [clientes, empleados] = await Promise.all([
    fetchClientes(),
    fetchEmpleados(),
  ])

  return { clientes, empleados }
}

function motivoPerfilNoDisponible(perfil, tipo) {
  if (tipo === 'Cliente') return esClienteGenerico(perfil) ? 'El cliente genérico NN no puede tener cuenta.' : ''
  if (perfil.estado === 'Activo') return ''
  return perfil.estado === 'Inactivo'
    ? 'El empleado está inactivo.'
    : 'No se pudo confirmar el estado laboral del empleado.'
}

// Consulta los perfiles que todavía no tienen cuenta.
export async function fetchPerfilesDisponibles() {
  const { clientes, empleados } = await obtenerDatosRelacionados()

  return {
    clientes: clientes.filter(
      (cliente) => cliente.id_usuario === null && !motivoPerfilNoDisponible(cliente, 'Cliente')
    ),

    empleados: empleados.filter(
      (empleado) => empleado.id_usuario === null && !motivoPerfilNoDisponible(empleado, 'Empleado')
    ),
  }
}

// Obtiene los perfiles asociados mediante id_usuario.
function obtenerPerfiles(idUsuario, clientes, empleados) {
  const clientesVinculados = clientes.filter(item => item.id_usuario === idUsuario)
  const empleadosVinculados = empleados.filter(item => item.id_usuario === idUsuario)
  const total = clientesVinculados.length + empleadosVinculados.length

  return {
    cliente: clientesVinculados[0] ?? null,
    empleado: empleadosVinculados[0] ?? null,
    errorPerfil: total === 1 ? '' : total === 0
      ? 'La cuenta no tiene un perfil asociado.'
      : 'La cuenta tiene más de un perfil asociado.',
  }
}

// Valida el perfil seleccionado durante la creación.
function validarPerfil(data, clientes, empleados) {
  const tieneCliente =
    data.id_cliente != null && data.id_cliente !== ''

  const tieneEmpleado =
    data.id_empleado != null && data.id_empleado !== ''

  if (tieneCliente === tieneEmpleado) {
    throw new ErrorUsuario(
      'Selecciona un cliente o empleado para vincular la cuenta.', 'idPerfil'
    )
  }

  const tipoPerfil = tieneCliente ? 'Cliente' : 'Empleado'

  const idSolicitado = tieneCliente ? data.id_cliente : data.id_empleado
  if (tieneCliente && esClienteGenerico({ id: idSolicitado })) {
    throw new ErrorUsuario('El cliente genérico NN no puede tener cuenta.', 'idPerfil')
  }
  const id = normalizarId(idSolicitado)
  if (id == null) throw new ErrorUsuario('El identificador del perfil no es válido.', 'idPerfil')
  const perfil = (tieneCliente ? clientes : empleados).find(item => item.id === id)
  if (!perfil) throw new ErrorUsuario('El perfil seleccionado no existe.', 'idPerfil')
  if (perfil.id_usuario !== null) {
    throw new ErrorUsuario('El perfil ya tiene una cuenta o no se pudo confirmar su disponibilidad.', 'idPerfil')
  }
  const motivo = motivoPerfilNoDisponible(perfil, tipoPerfil)
  if (motivo) throw new ErrorUsuario(motivo, 'idPerfil')

  return { perfil, tipoPerfil }
}

function validarCompatibilidadRol(idRol, tipoPerfil) {
  if (!esRolCompatible(idRol, tipoPerfil)) {
    throw new ErrorUsuario('El rol seleccionado no es compatible con el perfil.', 'id_rol')
  }
}

// Construye el usuario para mostrarlo en la interfaz.
function mapearUsuario(usuario, clientes, empleados) {
  const { cliente, empleado, errorPerfil } = obtenerPerfiles(
    usuario.id,
    clientes,
    empleados
  )

  const rol = getRolPorId(usuario.id_rol)
  const perfil = cliente ?? empleado
  const bloqueoPerfil = perfil ? motivoPerfilNoDisponible(perfil, cliente ? 'Cliente' : 'Empleado') : ''

  // No se exponen credenciales a los componentes.
  const { id, email, id_rol, estado } = usuario

  return {
    id, email, id_rol, estado,

    rol: rol?.nombre ?? 'Sin rol',
    estadoRol: rol?.estado ?? null,
    errorPerfil,
    bloqueoPerfil,

    cliente,
    empleado,

    id_cliente: cliente?.id ?? null,
    id_empleado: empleado?.id ?? null,

    tipoPerfil: cliente
      ? 'Cliente'
      : empleado
        ? 'Empleado'
        : null,

    nombre: perfil?.nombre ?? null,
    documento: perfil?.documento ?? null,
    tipoDocumento: perfil?.tipoDocumento ?? null,
    telefono: empleado?.telefono ?? null,
  }
}

// Obtiene los privilegios efectivos mediante el ID del rol.
export function getModulosVisibles(usuario) {
  const cuenta = buscarUsuario(usuario?.id)
  if (cuenta?.estado !== 'Activo' || usuario.errorPerfil || usuario.bloqueoPerfil ||
    !esRolCompatible(cuenta.id_rol, usuario.tipoPerfil)) return []

  const privilegios = getPrivilegiosPorId(cuenta.id_rol)

  return MODULOS.filter(
    (modulo) => privilegios[modulo]?.length > 0
  ).map((modulo) => ({
    nombre: modulo,
    acciones: [...privilegios[modulo]],
    esExtra: false,
  }))
}

// Consulta todas las cuentas con sus datos relacionados.
export async function fetchUsuarios() {
  await delay(400)

  const { clientes, empleados } = await obtenerDatosRelacionados()

  return usuarios.map((usuario) =>
    mapearUsuario(usuario, clientes, empleados)
  )
}

function obtenerCuentaSesion() {
  const id = getIdCuentaSesion()
  if (id == null) throw new ErrorUsuario('Inicia sesión en el panel para consultar tu perfil.')
  const usuario = buscarUsuario(id)
  if (usuario?.estado !== 'Activo') throw new ErrorUsuario('La cuenta de la sesión no está activa o no existe.')

  const cliente = getClientePorCuenta(id)
  const empleado = getEmpleadoPorCuenta(id)
  if (Boolean(cliente) === Boolean(empleado) ||
    (cliente && tieneCuentaEmpleado(id)) || (empleado && tieneCuentaCliente(id))) {
    throw new ErrorUsuario('La cuenta no tiene una asociación de perfil válida.')
  }

  const cuenta = mapearUsuario(usuario, cliente ? [cliente] : [], empleado ? [empleado] : [])
  if (cuenta.estadoRol !== 'Activo' || !esRolCompatible(cuenta.id_rol, cuenta.tipoPerfil)) {
    throw new ErrorUsuario('El rol de la cuenta no está activo o es incompatible con el perfil.')
  }
  if (cuenta.bloqueoPerfil) throw new ErrorUsuario(cuenta.bloqueoPerfil)
  return cuenta
}

export function obtenerPrivilegiosCuentaSesion() {
  try {
    const cuenta = obtenerCuentaSesion()
    return cuenta.tipoPerfil === 'Empleado' ? getPrivilegiosPorId(cuenta.id_rol) : {}
  } catch (error) {
    if (error instanceof ErrorUsuario) return {}
    throw error
  }
}

export async function getUsuarioActual() {
  await delay(300)
  return obtenerCuentaSesion()
}

// Crea una cuenta vinculada con un perfil existente.
// El administrador no establece la contraseña del usuario.
export async function createUsuario(data) {
  validarCamposCuenta(data, true)
  await delay(600)

  const { clientes, empleados } = await obtenerDatosRelacionados()
  const validado = validarUsuario(data)

  const { perfil, tipoPerfil } = validarPerfil(
    data,
    clientes,
    empleados
  )

  validarCompatibilidadRol(validado.id_rol, tipoPerfil)

  const nuevo = {
    id: nextId,
    ...validado,
    passwordhash: 'SIMULADO',
  }

  const { cliente, empleado } = obtenerPerfiles(nuevo.id, clientes, empleados)
  if (cliente || empleado) {
    throw new Error('El identificador de la nueva cuenta ya tiene un perfil vinculado.')
  }

  // La cuenta solo queda registrada si se completa el vínculo síncrono.
  const esCliente = tipoPerfil === 'Cliente'
  let perfilVinculado
  usuarios = [...usuarios, nuevo]
  try {
    perfilVinculado = esCliente
      ? vincularUsuarioCliente(perfil.id, nuevo.id)
      : vincularUsuarioEmpleado(perfil.id, nuevo.id)
  } catch (error) {
    usuarios = usuarios.filter(usuario => usuario.id !== nuevo.id)
    throw new ErrorUsuario(error.message || 'No se pudo vincular el perfil.', 'idPerfil')
  }
  nextId++

  return mapearUsuario(
    nuevo,
    esCliente ? [perfilVinculado] : [],
    esCliente ? [] : [perfilVinculado]
  )
}

// Actualiza correo y rol sin modificar el perfil asociado.
async function guardarUsuario(id, data) {
  validarCamposCuenta(data)
  await delay(600)

  const { clientes, empleados } = await obtenerDatosRelacionados()
  const existente = buscarUsuario(id)

  if (!existente) {
    throw new ErrorUsuario('El usuario que intentas actualizar no existe.')
  }

  const validado = validarUsuario(data, existente.id)

  const { cliente, empleado, errorPerfil } = obtenerPerfiles(existente.id, clientes, empleados)
  if (errorPerfil) throw new ErrorUsuario(errorPerfil)

  validarCompatibilidadRol(
    validado.id_rol,
    cliente ? 'Cliente' : 'Empleado'
  )

  // Protege al último Gerente activo del sistema.
  if (
    esUnicoGerente(existente) && validado.id_rol !== existente.id_rol
  ) {
    throw new ErrorUsuario(
      'No puedes cambiar el rol ni desactivar al único Gerente activo del sistema.'
    )
  }

  if (validado.email === existente.email && validado.id_rol === existente.id_rol && validado.estado === existente.estado) {
    throw new ErrorUsuario('No hay cambios para guardar.')
  }

  const actualizado = {
    ...existente,
    ...validado,
  }

  usuarios = usuarios.map((item) =>
    item.id === existente.id ? actualizado : item
  )

  if (existente.id === getIdCuentaSesion()) notificarCambioSesion()
  return mapearUsuario(actualizado, clientes, empleados)
}

export function updateUsuario(id, data) {
  return conOperacionCuenta(id, idCuenta => guardarUsuario(idCuenta, data))
}

// Se actualizan exclusivamente los datos de contacto de la cuenta de sesión.
export function updatePerfil(data) {
  const id = getIdCuentaSesion()
  if (id == null) throw new ErrorUsuario('Inicia sesión en el panel para editar tu perfil.')
  const revision = getRevisionSesion()
  return conOperacionCuenta(id, async () => {
    await delay(300)
    if (getRevisionSesion() !== revision) throw new ErrorUsuario('La sesión cambió. Vuelve a abrir tu perfil.')
    const cuenta = obtenerCuentaSesion()
    const campos = cuenta.tipoPerfil === 'Empleado' ? ['email', 'telefono'] : ['email']
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(campo => !campos.includes(campo))) {
      throw new ErrorUsuario('La solicitud contiene datos inválidos o campos protegidos.')
    }

    const email = Object.hasOwn(data, 'email') ? normalizarEmail(data.email) : cuenta.email
    const errorEmail = validarEmailUsuario(email, cuenta.id)
    if (errorEmail) throw new ErrorUsuario(errorEmail, 'email')

    const cambiaTelefono = Object.hasOwn(data, 'telefono') &&
      String(data.telefono ?? '').trim() !== cuenta.telefono
    if (cambiaTelefono) {
      const errorTelefono = validarTelefonoEmpleado(data.telefono)
      if (errorTelefono) throw new ErrorUsuario(errorTelefono, 'telefono')
    }
    if (email === cuenta.email && !cambiaTelefono) throw new ErrorUsuario('No hay cambios para guardar.')

    // Ambas escrituras locales se completan sin ceder el control entre ellas.
    if (cambiaTelefono) actualizarTelefonoEmpleado(cuenta.id_empleado, data.telefono)
    if (email !== cuenta.email) buscarUsuario(id).email = email

    const actualizado = obtenerCuentaSesion()
    notificarCambioSesion()
    return actualizado
  })
}

export function cuentaTieneRolCliente(id) {
  return buscarUsuario(id)?.id_rol === CLIENTE_ROL_ID
}

export function getCuentaCliente(cliente) {
  if (!cliente || getClientePorCuenta(cliente.id_usuario)?.id !== cliente.id ||
    tieneCuentaEmpleado(cliente.id_usuario)) return null
  const cuenta = buscarUsuario(cliente.id_usuario)
  if (cuenta?.id_rol !== CLIENTE_ROL_ID) return null
  const rol = getRolPorId(cuenta.id_rol)
  return {
    id: cuenta.id, email: cuenta.email, estado: cuenta.estado,
    rol: rol?.nombre ?? 'Sin rol',
  }
}

export function getCuentaEmpleado(empleado) {
  if (!empleado || getEmpleadoPorCuenta(empleado.id_usuario)?.id !== empleado.id ||
    tieneCuentaCliente(empleado.id_usuario)) return null
  const cuenta = buscarUsuario(empleado.id_usuario)
  if (!cuenta) return null
  const rol = getRolPorId(cuenta.id_rol)
  return {
    id: cuenta.id, email: cuenta.email, id_rol: cuenta.id_rol, estado: cuenta.estado,
    rol: rol?.nombre ?? 'Sin rol', estadoRol: rol?.estado ?? null,
  }
}

function esGerenteConAcceso(cuenta) {
  return cuenta?.id_rol === GERENTE_ID &&
    cuenta.estado === 'Activo' &&
    getRolPorId(GERENTE_ID)?.estado === 'Activo' &&
    getEmpleadoPorCuenta(cuenta.id)?.estado === 'Activo' &&
    !tieneCuentaCliente(cuenta.id)
}

export function motivoBloqueoBajaEmpleado(empleado) {
  if (empleado.estado !== 'Activo' || empleado.id_usuario == null) return ''
  if (empleado.id_usuario === ID_SESION_SIMULADA) return 'No puedes desactivar el perfil laboral de la sesión actual.'
  if (!getCuentaEmpleado(empleado)) return 'No se pudo verificar la cuenta asociada al empleado.'
  return esUnicoGerente(buscarUsuario(empleado.id_usuario))
    ? 'Debe quedar al menos un Gerente con acceso efectivo.'
    : ''
}

// Determina si la cuenta es el último Gerente con acceso efectivo.
export function esUnicoGerente(usuario) {
  if (!esGerenteConAcceso(usuario)) return false

  const gerentesActivos = usuarios.filter(esGerenteConAcceso)

  return (
    gerentesActivos.length === 1 &&
    gerentesActivos[0].id === usuario.id
  )
}

export function motivoBloqueoEstadoUsuario(usuario) {
  if (!usuario) return ''
  if (esUnicoGerente(usuario)) {
    return 'No puedes desactivar al único Gerente activo del sistema.'
  }
  if (usuario.estado === 'Activo' && usuario.id === ID_SESION_SIMULADA) {
    return 'No puedes desactivar la cuenta de la sesión actual.'
  }
  if (usuario.estado !== 'Inactivo') return ''
  if (usuario.estadoRol !== 'Activo') {
    return 'No puedes reactivar esta cuenta porque su rol está inactivo o no está disponible.'
  }
  if (usuario.errorPerfil || usuario.bloqueoPerfil) return usuario.errorPerfil || usuario.bloqueoPerfil
  if (!esRolCompatible(usuario.id_rol, usuario.tipoPerfil)) {
    return 'No puedes reactivar esta cuenta porque su rol no es compatible con el perfil.'
  }
  return ''
}

// Desactiva o reactiva una cuenta sin eliminar sus registros.
async function guardarEstadoUsuario(id, estadoAnterior) {
  await delay(600)
  const { clientes, empleados } = await obtenerDatosRelacionados()

  const existente = buscarUsuario(id)

  if (!existente) {
    throw new Error('El usuario que intentas modificar no existe.')
  }

  if (estadoAnterior !== undefined && existente.estado !== estadoAnterior) {
    throw new ErrorUsuario('El estado de la cuenta cambió. Consulta el listado antes de reintentar.')
  }

  const motivoBloqueo = motivoBloqueoEstadoUsuario(
    mapearUsuario(existente, clientes, empleados)
  )
  if (motivoBloqueo) throw new ErrorUsuario(motivoBloqueo)

  const actualizado = {
    ...existente,
    estado: existente.estado === 'Activo' ? 'Inactivo' : 'Activo',
  }

  usuarios = usuarios.map((item) =>
    item.id === existente.id ? actualizado : item
  )

  return mapearUsuario(actualizado, clientes, empleados)
}


export function toggleEstadoUsuario(id, estadoAnterior) {
  return conOperacionCuenta(id, idCuenta => guardarEstadoUsuario(idCuenta, estadoAnterior))
}

// Reutiliza las reglas de Gestión de Acceso sin verificar ni persistir credenciales.
export function erroresCambioPassword({ actual, nueva, confirmar }) {
  const errorNueva = validarCampo('password', { password: nueva }, 'register')
  return {
    actual: validarCampo('password', { password: actual }, 'login'),
    nueva: errorNueva || (actual === nueva ? 'La nueva contraseña debe ser diferente a la actual.' : ''),
    confirmar: validarCampo('confirmPassword', { confirmPassword: confirmar, password: nueva }, 'register'),
  }
}

export function cambiarPassword(datos) {
  const id = getIdCuentaSesion()
  if (id == null) throw new ErrorUsuario('Inicia sesión en el panel para comprobar los requisitos de contraseña.')
  const revision = getRevisionSesion()
  return conOperacionCuenta(id, async () => {
    await delay(600)
    if (getRevisionSesion() !== revision) throw new ErrorUsuario('La sesión cambió. Vuelve a abrir tu perfil.')
    obtenerCuentaSesion()
    const campos = ['actual', 'nueva', 'confirmar']
    if (!datos || typeof datos !== 'object' || Array.isArray(datos) ||
      Object.keys(datos).some(campo => !campos.includes(campo)) ||
      campos.some(campo => typeof datos[campo] !== 'string')) {
      throw new ErrorUsuario('Debes completar los tres campos de contraseña sin incluir otros datos.')
    }

    const error = Object.entries(erroresCambioPassword(datos)).find(([, mensaje]) => mensaje)
    if (error) throw new ErrorUsuario(error[1], error[0])
    return { simulado: true }
  })
}
