import { ValidationError } from './errors.js'

// Reglas de nombres, documentos y teléfonos de personas (clientes y empleados).
// Son las mismas de los formularios del frontend (features/auth/utils/authValidations.js).
// Cada error lleva { campo } en details para marcar el campo del formulario.

export const MAX_NOMBRE = 80
const DOCUMENTOS_NUMERICOS = ['CC', 'TI', 'CE', 'PPT']
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y'])
const NOMBRE_RE = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u
const RAZON_SOCIAL_RE = /^[\p{L}\p{M}\p{N} .,'’&()-]+$/u

const error = (campo, mensaje) => new ValidationError(mensaje, { campo })
const texto = (valor) => (typeof valor === 'string' ? valor : '')
const espacios = (valor) => texto(valor).normalize('NFC').trim().replace(/\s+/g, ' ')

// "maría  DE la cruz" → "María de la Cruz"
export function normalizarNombre(valor) {
  return espacios(valor)
    .toLocaleLowerCase('es-CO')
    .split(' ')
    .map((palabra, i) =>
      i > 0 && PARTICULAS.has(palabra) ? palabra : palabra.replace(/(^|[-'’])\p{L}/gu, (l) => l.toLocaleUpperCase('es-CO'))
    )
    .join(' ')
}

// Nombre de una persona: solo letras, 3 a 80 caracteres y sin secuencias sin sentido
export function validarNombrePersonal(valor) {
  const nombre = normalizarNombre(valor)
  if (nombre.length < 3 || nombre.length > MAX_NOMBRE || !NOMBRE_RE.test(nombre)) {
    throw error('nombre', `Ingresa un nombre válido de 3 a ${MAX_NOMBRE} caracteres (solo letras).`)
  }
  const palabras = nombre.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[ '’-]+/)
  const incoherente = palabras.some((p) =>
    /(\p{L})\1{3,}/u.test(p) ||
    /[b-df-hj-np-tv-z]{7}/.test(p) ||
    /([a-z]{2,4})\1{2,}/.test(p) ||
    (p.length >= 20 && /([a-z]{3}).*\1.*\1/.test(p))
  )
  if (incoherente) throw error('nombre', 'Ingresa un nombre personal válido.')
  return nombre
}

// Razón social (clientes con NIT): letras, números y . , ' & ( ) -
export function validarRazonSocial(valor) {
  const nombre = espacios(valor)
  if (nombre.length < 3 || nombre.length > MAX_NOMBRE || !RAZON_SOCIAL_RE.test(nombre) || !/\p{L}/u.test(nombre)) {
    throw error('nombre', `Ingresa una razón social válida de 3 a ${MAX_NOMBRE} caracteres.`)
  }
  return nombre
}

const maximoDocumento = (tipo) => (tipo === 'CC' ? 10 : 15)

// Número de documento según su tipo; devuelve el número sin espacios y en mayúsculas
export function validarDocumento(tipo, numero) {
  const valor = texto(numero).replace(/\s/g, '').toUpperCase()
  if (DOCUMENTOS_NUMERICOS.includes(tipo)) {
    const maximo = maximoDocumento(tipo)
    if (!/^\d+$/.test(valor) || /^0+$/.test(valor) || valor.length < 5 || valor.length > maximo) {
      throw error('numeroDocumento', `El documento debe tener entre 5 y ${maximo} dígitos y no puede contener solo ceros.`)
    }
  } else if (tipo === 'NIT') {
    if (!/^\d{5,15}(?:-\d)?$/.test(valor) || /^0+(?:-\d)?$/.test(valor)) throw error('numeroDocumento', 'Ingresa un NIT válido.')
  } else if (tipo === 'PAS') {
    if (!/^[A-Z0-9]{5,20}$/.test(valor) || /^0+$/.test(valor)) {
      throw error('numeroDocumento', 'El pasaporte debe tener entre 5 y 20 letras o números.')
    }
  } else {
    throw error('tipoDocumento', 'Selecciona un tipo de documento válido.')
  }
  return valor
}

// Celular colombiano: 10 dígitos que empiezan por 3
export function validarTelefono(valor) {
  const telefono = texto(valor).replace(/\s/g, '')
  if (!/^3\d{9}$/.test(telefono)) throw error('telefono', 'Ingresa un celular colombiano válido de 10 dígitos.')
  return telefono
}

// Tipo dentro de los permitidos (el genérico NN tiene su propio mensaje)
export function validarTipoDocumento(tipo, permitidos) {
  if (tipo === 'NN') throw error('tipoDocumento', 'NN está reservado para el cliente genérico del sistema.')
  if (!permitidos.includes(tipo)) throw error('tipoDocumento', `Tipo de documento no válido. Permitidos: ${permitidos.join(', ')}.`)
  return tipo
}
