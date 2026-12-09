// TEMPORAL (hasta el login real, fase 4.9): copia simulada de los perfiles que usa el módulo Usuarios
// (cuentas, registro, perfil) y el encargado de Producción. La pantalla de Clientes y la de Empleados
// ya usan la API; esto se elimina cuando las cuentas vivan en la base de datos.
import { normalizarNombre, validarCampo, validarNombrePersonal } from '../../auth/utils/authValidations.js'
import { getIdCuentaSesion, notificarCambioSesion } from '../../auth/services/authService.js'
import { tieneCuentaCliente } from './clientesSimulados.js'

export const TIPOS_DOCUMENTO = ['CC', 'CE', 'PPT']

const empleadosIniciales = [
  {
    id: 1,
    nombre: 'Ana Martínez',
    tipoDocumento: 'CC',
    documento: '1023456789',
    telefono: '3001234567',
    estado: 'Activo',
    id_usuario: 1,
  },
  {
    id: 2,
    nombre: 'María Fernanda López',
    tipoDocumento: 'CC',
    documento: '1034567890',
    telefono: '3102345678',
    estado: 'Activo',
    id_usuario: 4,
  },
  {
    id: 3,
    nombre: 'Andrés Felipe Ramírez',
    tipoDocumento: 'CC',
    documento: '1045678901',
    telefono: '3203456789',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 4,
    nombre: 'Laura Camila Torres',
    tipoDocumento: 'CC',
    documento: '1056789012',
    telefono: '3014567890',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 5,
    nombre: 'Juan Sebastián Pérez',
    tipoDocumento: 'CC',
    documento: '1067890123',
    telefono: '3155678901',
    estado: 'Activo',
    id_usuario: 2,
  },
  {
    id: 6,
    nombre: 'Daniela Marcela Ruiz',
    tipoDocumento: 'CC',
    documento: '1078901234',
    telefono: '3006789012',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 7,
    nombre: 'Santiago Alejandro Gómez',
    tipoDocumento: 'CC',
    documento: '1089012345',
    telefono: '3000000007',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 8,
    nombre: 'Valentina Andrea Castro',
    tipoDocumento: 'CC',
    documento: '1090123456',
    telefono: '3000000008',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 9,
    nombre: 'Miguel Ángel Restrepo',
    tipoDocumento: 'CC',
    documento: '1101234567',
    telefono: '3000000009',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 10,
    nombre: 'Isabella Sofía Moreno',
    tipoDocumento: 'CC',
    documento: '1112345678',
    telefono: '3000000010',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 11,
    nombre: 'Gabriel Antonio Mendoza',
    tipoDocumento: 'CE',
    documento: '900123456',
    telefono: '3000000011',
    estado: 'Activo',
    id_usuario: null,
  },
  {
    id: 12,
    nombre: 'Alejandro Martín Vargas',
    tipoDocumento: 'PAS',
    documento: 'AB123456',
    telefono: '3000000012',
    estado: 'Activo',
    id_usuario: null,
  },
]


let empleados = [...empleadosIniciales]


const esperar = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms))
let siguienteId = Math.max(...empleados.map(({ id }) => id)) + 1
const documentosHistoricos = new Map()
const operaciones = new Set()

export class ErrorEmpleado extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

function normalizarId(id) {
  const valor = typeof id === 'string' ? Number(id) : id
  return Number.isSafeInteger(valor) && valor > 0 && (typeof id !== 'string' || String(valor) === id) ? valor : null
}

function buscarEmpleado(id) {
  const valor = normalizarId(id)
  return empleados.find(empleado => empleado.id === valor)
}

export function getEmpleadoPorCuenta(id) {
  const valor = normalizarId(id)
  if (valor == null) return null
  const vinculados = empleados.filter(empleado => empleado.id_usuario === valor)
  return vinculados.length === 1 ? { ...vinculados[0] } : null
}

export function tieneCuentaEmpleado(id) {
  const valor = normalizarId(id)
  return valor != null && empleados.some(empleado => empleado.id_usuario === valor)
}

export function getEmpleadoPorReferencia(referencia) {
  if (typeof referencia !== 'string') return null
  const empleado = referencia.startsWith('empleado:')
    ? buscarEmpleado(referencia.slice('empleado:'.length))
    : buscarEmpleado(documentosHistoricos.get(referencia)) ??
      empleados.find(item => item.documento === referencia)
  return empleado ? { ...empleado } : null
}

export function normalizarDatosEmpleado(data) {
  return {
    nombre: normalizarNombre(String(data.nombre ?? '')),
    tipoDocumento: String(data.tipoDocumento ?? '').trim(),
    documento: String(data.documento ?? '').trim().toUpperCase(),
    telefono: String(data.telefono ?? '').trim(),
  }
}

export function erroresEmpleado(datos, anterior) {
  const errores = {}
  const { nombre, tipoDocumento, documento, telefono } = datos
  const errorNombre = validarNombrePersonal(nombre)
  if (errorNombre) errores.nombre = errorNombre

  const conservaDocumento = anterior?.tipoDocumento === tipoDocumento && documento === anterior.documento
  const conservaPasaporte = conservaDocumento && tipoDocumento === 'PAS'
  if (!TIPOS_DOCUMENTO.includes(tipoDocumento) && !conservaPasaporte) {
    errores.tipoDocumento = 'Selecciona CC, CE o PPT.'
  } else if (!conservaDocumento) {
    const errorDocumento = validarCampo('documentNumber', { documentNumber: documento, documentType: tipoDocumento })
    if (errorDocumento) errores.documento = errorDocumento
  }

  if (!errores.tipoDocumento && !errores.documento && empleados.some(empleado =>
    empleado.id !== anterior?.id && empleado.tipoDocumento === tipoDocumento && empleado.documento === documento
  )) {
    errores.documento = 'Ya existe un empleado con ese tipo y número de documento.'
  }

  const errorTelefono = validarTelefonoEmpleado(telefono)
  if (errorTelefono) errores.telefono = errorTelefono
  return errores
}

export function validarTelefonoEmpleado(telefono) {
  return /^3\d{9}$/.test(String(telefono ?? '').trim())
    ? '' : 'Ingresa un celular colombiano válido de 10 dígitos.'
}

// Cambio exclusivo de contacto, coordinado con las demás mutaciones del empleado.
export function actualizarTelefonoEmpleado(id, telefono) {
  const empleado = buscarEmpleado(id)
  if (!empleado || empleado.estado !== 'Activo') throw new ErrorEmpleado('El perfil laboral no está disponible.')
  if (operaciones.has(empleado.id)) throw new ErrorEmpleado('Ya hay una operación en curso para el empleado.')
  const error = validarTelefonoEmpleado(telefono)
  if (error) throw new ErrorEmpleado(error, 'telefono')
  empleado.telefono = String(telefono).trim()
}

function validarDatos(data, anterior) {
  const campos = ['nombre', 'tipoDocumento', 'documento', 'telefono']
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(campo => !campos.includes(campo))) {
    throw new ErrorEmpleado('La solicitud incluye datos inválidos o campos protegidos.')
  }
  const datos = normalizarDatosEmpleado(data)
  const error = Object.entries(erroresEmpleado(datos, anterior))[0]
  if (error) throw new ErrorEmpleado(error[1], error[0])
  return datos
}

export async function fetchEmpleados() {
  await esperar()
  return empleados.map(empleado => ({ ...empleado }))
}

export async function buscarEmpleadoPorDocumento(documento, tipoDocumento) {
  await esperar(300)
  const numero = String(documento ?? '').trim().toUpperCase()
  const empleado = empleados.find(item => item.documento === numero &&
    (!tipoDocumento || item.tipoDocumento === tipoDocumento))
  return empleado ? { ...empleado } : null
}

export async function createEmpleado(data) {
  await esperar(500)
  const datos = validarDatos(data)
  const nuevo = { id: siguienteId++, ...datos, estado: 'Activo', id_usuario: null }
  empleados = [...empleados, nuevo]
  return { ...nuevo }
}

async function conOperacion(id, ejecutar) {
  const valor = normalizarId(id)
  if (valor == null) throw new ErrorEmpleado('El identificador del empleado no es válido.')
  if (operaciones.has(valor)) throw new ErrorEmpleado('Ya hay una operación en curso para el empleado.')
  operaciones.add(valor)
  try {
    await esperar(500)
    const empleado = buscarEmpleado(valor)
    if (!empleado) throw new ErrorEmpleado('No se encontró el empleado.')
    return await ejecutar(empleado)
  } finally {
    operaciones.delete(valor)
  }
}

export function updateEmpleado(id, data) {
  return conOperacion(id, empleado => {
    const datos = validarDatos(data, empleado)
    if (Object.keys(datos).every(campo => datos[campo] === empleado[campo])) {
      throw new ErrorEmpleado('No hay cambios para guardar.')
    }
    if (datos.documento !== empleado.documento && !documentosHistoricos.has(empleado.documento)) {
      documentosHistoricos.set(empleado.documento, empleado.id)
    }
    Object.assign(empleado, datos)
    if (empleado.id_usuario != null && empleado.id_usuario === getIdCuentaSesion()) notificarCambioSesion()
    return { ...empleado }
  })
}

export function cambiarEstadoEmpleado(id, estadoAnterior) {
  return conOperacion(id, async empleado => {
    if (!['Activo', 'Inactivo'].includes(empleado.estado) ||
      (estadoAnterior !== undefined && estadoAnterior !== empleado.estado)) {
      throw new ErrorEmpleado('El estado laboral cambió o no se pudo verificar. Consulta el listado.')
    }

    if (empleado.estado === 'Activo') {
      const { motivoBloqueoBajaEmpleado } = await import('./usuariosService.js')
      const motivo = motivoBloqueoBajaEmpleado(empleado)
      if (motivo) throw new ErrorEmpleado(motivo)
    }
    empleado.estado = empleado.estado === 'Activo' ? 'Inactivo' : 'Activo'
    return { ...empleado }
  })
}

export function vincularUsuarioEmpleado(idEmpleado, idUsuario) {
  const empleado = buscarEmpleado(idEmpleado)
  if (!empleado || empleado.estado !== 'Activo') {
    throw new ErrorEmpleado('El empleado no existe o no está activo.')
  }
  if (empleado.id_usuario !== null) {
    throw new ErrorEmpleado('Este empleado ya tiene una cuenta de acceso.')
  }
  const usuarioId = normalizarId(idUsuario)
  if (usuarioId == null) throw new ErrorEmpleado('El identificador del usuario no es válido.')
  if (tieneCuentaEmpleado(usuarioId) || tieneCuentaCliente(usuarioId)) {
    throw new ErrorEmpleado('Esta cuenta ya está vinculada a un perfil.')
  }
  empleado.id_usuario = usuarioId
  return { ...empleado }
}

// TEMPORAL (4.9c): rol de las cuentas simuladas, solo para el encargado de Producción
// (cuenta 1 Gerente, cuenta 2 Panadero, cuenta 4 Vendedor). Se va cuando el encargado sea real.
const ROL_CUENTA_SIMULADA = { 1: 1, 2: 2, 4: 4 }
export function getCuentaEmpleadoSimulada(empleado) {
  const idRol = ROL_CUENTA_SIMULADA[empleado?.id_usuario]
  return idRol ? { id: empleado.id_usuario, id_rol: idRol, estado: 'Activo', estadoRol: 'Activo' } : null
}
