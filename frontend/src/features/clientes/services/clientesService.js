// Clientes con la API (/clientes). El backend revisa lo mismo que el formulario y además que el
// documento no se repita; sus errores llegan como ErrorCliente con el campo que hay que marcar.
// Forma en pantalla: { id, nombre, tipoDocumento, documento, id_usuario }
import { http } from '@shared/api/http'
import { FORMATO_RAZON_SOCIAL, MAX_NOMBRE_COMPLETO, normalizarNombre, validarCampo, validarNombrePersonal } from '../../auth/utils/authValidations.js'

export const CLIENTE_NN_ID = 'NN'
export const TIPOS_DOCUMENTO = Object.freeze(['CC', 'TI', 'CE', 'NIT', 'PAS', 'PPT'])

export class ErrorCliente extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

const esNN = (valor) => typeof valor === 'string' && valor.trim().toUpperCase() === CLIENTE_NN_ID

export function esClienteGenerico(cliente) {
  return Boolean(cliente && [cliente.tipoDocumento, cliente.documento].some(esNN))
}

const aClienteUI = (c) => ({
  id: c.id,
  nombre: c.nombre,
  tipoDocumento: c.tipoDocumento,
  documento: c.numeroDocumento,
  id_usuario: c.idUsuario ?? null,
})

const aCuerpo = ({ nombre, tipoDocumento, documento }) => ({ nombre, tipoDocumento, numeroDocumento: documento })

// El campo del backend (numeroDocumento) es "documento" en el formulario
async function operar(llamada) {
  try {
    return aClienteUI(await llamada())
  } catch (error) {
    const campo = error.details?.campo === 'numeroDocumento' ? 'documento' : error.details?.campo
    throw new ErrorCliente(error.message, campo)
  }
}

export function normalizarDatosCliente(data) {
  const tipoDocumento = String(data.tipoDocumento ?? '').trim()
  const nombre = String(data.nombre ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
  return {
    nombre: tipoDocumento === 'NIT' ? nombre : normalizarNombre(nombre),
    tipoDocumento,
    documento: String(data.documento ?? '').trim().toUpperCase(),
  }
}

// Formato de cada campo (que el documento no se repita lo revisa el backend al guardar)
export function erroresCliente(datos) {
  const errores = {}
  const { nombre, tipoDocumento, documento } = datos
  if (tipoDocumento === 'NIT') {
    if (nombre.length < 3 || nombre.length > MAX_NOMBRE_COMPLETO || !FORMATO_RAZON_SOCIAL.test(nombre) || !/\p{L}/u.test(nombre)) {
      errores.nombre = 'Ingresa una razón social válida de 3 a 80 caracteres.'
    }
  } else {
    const errorNombre = validarNombrePersonal(nombre)
    if (errorNombre) errores.nombre = errorNombre
  }

  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) {
    errores.tipoDocumento = esNN(tipoDocumento)
      ? 'NN está reservado para el cliente genérico del sistema.'
      : 'Selecciona un tipo de documento válido.'
  }
  if (esNN(tipoDocumento) || esNN(documento)) {
    errores.documento = 'NN está reservado para el cliente genérico del sistema.'
  } else if (!errores.tipoDocumento) {
    const mensaje = validarCampo('documentNumber', { documentNumber: documento, documentType: tipoDocumento })
    if (mensaje) errores.documento = mensaje
  }
  return errores
}

// Todos los clientes menos el genérico NN
export async function fetchClientes() {
  return (await http.get('/clientes/listado')).map(aClienteUI)
}

export const createCliente = (data) => operar(() => http.post('/clientes', aCuerpo(normalizarDatosCliente(data))))

export const updateCliente = (id, data) => operar(() => http.put(`/clientes/${id}`, aCuerpo(normalizarDatosCliente(data))))
