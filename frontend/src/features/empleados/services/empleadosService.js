// Empleados con la API (/empleados, solo Gerente). El backend revisa lo mismo que el formulario y además
// que el documento no se repita; sus errores llegan como ErrorEmpleado con el campo que hay que marcar.
// Forma en pantalla: { id, nombre, tipoDocumento, documento, telefono, estado: 'Activo' | 'Inactivo', id_usuario }
// TEMPORAL (4.9): las reglas que dependen de las cuentas (último Gerente, sesión actual) llegan con el login real.
import { http } from '@shared/api/http'
import { normalizarNombre, validarCampo, validarNombrePersonal } from '../../auth/utils/authValidations.js'

export const TIPOS_DOCUMENTO = ['CC', 'CE', 'PPT']

export class ErrorEmpleado extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

const aEmpleadoUI = (e) => ({
  id: e.id,
  nombre: e.nombre,
  tipoDocumento: e.tipoDocumento,
  documento: e.numeroDocumento,
  telefono: e.telefono,
  estado: e.activo ? 'Activo' : 'Inactivo',
  id_usuario: e.idUsuario ?? null,
})

const aCuerpo = ({ nombre, tipoDocumento, documento, telefono }) => ({ nombre, tipoDocumento, numeroDocumento: documento, telefono })

async function operar(llamada) {
  try {
    return aEmpleadoUI(await llamada())
  } catch (error) {
    const campo = error.details?.campo === 'numeroDocumento' ? 'documento' : error.details?.campo
    throw new ErrorEmpleado(error.message, campo)
  }
}

export function normalizarDatosEmpleado(data) {
  return {
    nombre: normalizarNombre(String(data.nombre ?? '')),
    tipoDocumento: String(data.tipoDocumento ?? '').trim(),
    documento: String(data.documento ?? '').trim().toUpperCase(),
    telefono: String(data.telefono ?? '').trim(),
  }
}

export function validarTelefonoEmpleado(telefono) {
  return /^3\d{9}$/.test(String(telefono ?? '').trim())
    ? '' : 'Ingresa un celular colombiano válido de 10 dígitos.'
}

// Formato de cada campo (que el documento no se repita lo revisa el backend al guardar)
export function erroresEmpleado(datos, anterior) {
  const errores = {}
  const { nombre, tipoDocumento, documento, telefono } = datos
  const errorNombre = validarNombrePersonal(nombre)
  if (errorNombre) errores.nombre = errorNombre

  const conservaDocumento = anterior?.tipoDocumento === tipoDocumento && documento === anterior.documento
  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) {
    errores.tipoDocumento = 'Selecciona CC, CE o PPT.'
  } else if (!conservaDocumento) {
    const errorDocumento = validarCampo('documentNumber', { documentNumber: documento, documentType: tipoDocumento })
    if (errorDocumento) errores.documento = errorDocumento
  }

  const errorTelefono = validarTelefonoEmpleado(telefono)
  if (errorTelefono) errores.telefono = errorTelefono
  return errores
}

export async function fetchEmpleados() {
  return (await http.get('/empleados')).map(aEmpleadoUI)
}

export const createEmpleado = (data) => operar(() => http.post('/empleados', aCuerpo(normalizarDatosEmpleado(data))))

export const updateEmpleado = (id, data) => operar(() => http.put(`/empleados/${id}`, aCuerpo(normalizarDatosEmpleado(data))))

// estadoAnterior es el que se veía en pantalla: se pide el contrario (si ya cambió, el backend responde 409)
export const cambiarEstadoEmpleado = (id, estadoAnterior) =>
  operar(() => http.patch(`/empleados/${id}/estado`, { activo: estadoAnterior !== 'Activo' }))
