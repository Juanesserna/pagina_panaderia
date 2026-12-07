// Tipos de documento admitidos en el registro.
export const DOC_TYPES = [
  ['CC', 'Cédula de ciudadanía (C.C.)'],
  ['TI', 'Tarjeta de identidad (T.I.)'],
  ['CE', 'Cédula de extranjería (C.E.)'],
  ['NIT', 'NIT'],
  ['PAS', 'Pasaporte'],
  ['PPT', 'Permiso por Protección Temporal (PPT)'],
]

export const NUMERIC_DOCS = ['CC', 'TI', 'CE', 'PPT']


export const MAX_NOMBRE_COMPLETO = 80
export const FORMATO_RAZON_SOCIAL = /^[\p{L}\p{M}\p{N} .,'\u2019&()-]+$/u

export function errorEntradaNombre(value, esRazonSocial = false) {
  if (value.length > MAX_NOMBRE_COMPLETO) return 'El nombre admite hasta 80 caracteres.'
  const permitido = esRazonSocial ? FORMATO_RAZON_SOCIAL : /^[\p{L}\p{M} '\u2019-]+$/u
  return !value || permitido.test(value) ? '' : 'El nombre contiene caracteres no permitidos.'
}

export function maximoDocumento(tipo) {
  if (tipo === 'CC') return 10
  if (tipo === 'PAS') return 20
  if (tipo === 'NIT') return 17
  if (NUMERIC_DOCS.includes(tipo)) return 15
  return undefined
}

export function errorEntradaDocumento(value, tipo) {
  if (!value) return ''
  const maximo = maximoDocumento(tipo)
  if (!maximo) return 'Selecciona primero el tipo de documento.'
  if (value.length > maximo) return 'El documento admite hasta ' + maximo + ' caracteres.'
  if (tipo === 'PAS') return /^[a-z0-9]+$/i.test(value) ? '' : 'El pasaporte solo admite letras y números.'
  if (tipo === 'NIT') return /^(?:\d{1,15}|\d{1,15}-\d?)$/.test(value) ? '' : 'Ingresa un NIT válido.'
  return /^\d+$/.test(value) ? '' : 'El documento solo admite dígitos.'
}

// Evalúa el resultado completo antes de que maxLength pueda recortar el texto pegado.
export function restringirPegado(event, validar, rechazar) {
  const { value, selectionStart, selectionEnd } = event.currentTarget
  const pegado = event.clipboardData.getData('text')
  const resultado = value.slice(0, selectionStart) + pegado + value.slice(selectionEnd)
  const error = validar(resultado)
  if (!error) return
  event.preventDefault()
  rechazar(error)
}

export const EMAIL_MAX_LENGTH = 120
export const PASSWORD_MAX_LENGTH = 72
export const ERROR_LIMITE_PASSWORD = 'La contraseña supera la longitud máxima permitida.'

export function excedeLimitePassword(value) {
  return new TextEncoder().encode(value).length > PASSWORD_MAX_LENGTH
}
export const NAME_MIN_LENGTH = 2
export const NAME_MAX_LENGTH = 40

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NAME_RE = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u

const REQUIRED = {
  documentType: 'Selecciona un tipo de documento.',
  documentNumber: 'Ingresa tu número de documento.',
  firstName: 'Ingresa tus nombres.',
  lastName: 'Ingresa tus apellidos.',
  email: 'Ingresa tu correo electrónico.',
  password: 'Ingresa tu contraseña.',
  confirmPassword: 'Confirma tu contraseña.',
  code: 'Ingresa el código de verificación.',
}

// Requisitos compartidos entre registro y recuperación.
export const PASSWORD_RULES = [
  {
    id: 'length',
    label: 'Mínimo 15 caracteres',
    test: (value) => [...value].length >= 15,
  },
  {
    id: 'uppercase',
    label: 'Una letra mayúscula',
    test: (value) => /\p{Lu}/u.test(value),
  },
  {
    id: 'lowercase',
    label: 'Una letra minúscula',
    test: (value) => /\p{Ll}/u.test(value),
  },
  {
    id: 'number',
    label: 'Un número',
    test: (value) => /\d/.test(value),
  },
  {
    id: 'symbol',
    label: 'Un carácter especial',
    test: (value) => /[\p{P}\p{S}]/u.test(value),
  },
  {
    id: 'maximum',
    label: 'Longitud máxima permitida',
    test: (value) => !excedeLimitePassword(value),
  },
]

export function normalizarNombre(value) {
  const particulas = new Set([
    'de', 'del', 'la', 'las', 'los', 'y',
  ])

  return value
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFC')
    .toLocaleLowerCase('es-CO')
    .split(' ')
    .map((palabra, index) => {
      if (index > 0 && particulas.has(palabra)) {
        return palabra
      }

      return palabra.replace(
        /(^|[-'\u2019])\p{L}/gu,
        (letra) => letra.toLocaleUpperCase('es-CO')
      )
    })
    .join(' ')
}

export function normalizarCorreo(value) {
  return value.trim().toLowerCase()
}

export function validarNombrePersonal(value, minimo = 3, maximo = MAX_NOMBRE_COMPLETO) {
  const nombre = normalizarNombre(value)
  if (nombre.length < minimo || nombre.length > maximo || !NAME_RE.test(nombre)) {
    return 'Ingresa un nombre válido de ' + minimo + ' a ' + maximo + ' caracteres.'
  }

  const palabras = nombre.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[ '\u2019-]+/)
  const incoherente = palabras.some(palabra =>
    /(\p{L})\1{3,}/u.test(palabra) ||
    /[b-df-hj-np-tv-z]{7}/.test(palabra) ||
    /([a-z]{2,4})\1{2,}/.test(palabra) ||
    (palabra.length >= 20 && /([a-z]{3}).*\1.*\1/.test(palabra))
  )
  return incoherente ? 'Ingresa un nombre personal válido.' : ''
}

function validarNombre(value) {
  return validarNombrePersonal(value, NAME_MIN_LENGTH, NAME_MAX_LENGTH)
}

function validarDocumento(value, tipo) {
  if (!tipo) {
    return 'Selecciona primero el tipo de documento.'
  }

  if (NUMERIC_DOCS.includes(tipo)) {
    const maximo = maximoDocumento(tipo)
    return /^\d+$/.test(value) && !/^0+$/.test(value) && value.length >= 5 && value.length <= maximo
      ? ''
      : 'El documento debe tener entre 5 y ' + maximo + ' dígitos y no puede contener solo ceros.'
  }

  if (tipo === 'NIT') {
    return /^\d{5,15}(?:-\d)?$/.test(value) && !/^0+(?:-\d)?$/.test(value)
      ? ''
      : 'Ingresa un NIT válido.'
  }

  if (tipo === 'PAS') {
    return /^[A-Za-z0-9]{5,20}$/.test(value) && !/^0+$/.test(value)
      ? ''
      : 'El pasaporte debe tener entre 5 y 20 letras o números.'
  }

  return 'Selecciona un tipo de documento válido.'
}

// Valida según el campo y el flujo de autenticación.
export function validarCampo(name, form, mode = 'login') {
  const raw = String(form[name] ?? '')
  const isPassword = ['password', 'confirmPassword'].includes(name)
  const value = isPassword ? raw : raw.trim()

  if (name === 'acceptTerms') {
    return form.acceptTerms
      ? ''
      : 'Debes aceptar los términos y condiciones.'
  }

  if (name === 'acceptPrivacy') {
    return form.acceptPrivacy
      ? ''
      : 'Debes autorizar el tratamiento de tus datos personales.'
  }

  if (!value) {
    return REQUIRED[name] ?? 'Este campo es obligatorio.'
  }

  switch (name) {
    case 'documentType':
      return DOC_TYPES.some(([id]) => id === value)
        ? ''
        : 'Selecciona un tipo de documento válido.'

    case 'documentNumber':
      return validarDocumento(value, form.documentType)

    case 'firstName':
    case 'lastName':
      return validarNombre(value)

    case 'email':
      return value.length <= EMAIL_MAX_LENGTH &&
        EMAIL_RE.test(value)
        ? ''
        : 'Ingresa un correo electrónico válido.'

    case 'password': {
      // El login no exige los requisitos de creación
      // a contraseñas de cuentas existentes.
      if (mode === 'login') {
        return value.length <= 128
          ? ''
          : 'La contraseña supera la longitud permitida.'
      }

      if (excedeLimitePassword(value)) return ERROR_LIMITE_PASSWORD
      const failed = PASSWORD_RULES.find(
        (rule) => !rule.test(value)
      )

      return failed
        ? `Requisito pendiente: ${failed.label.toLowerCase()}.`
        : ''
    }

    case 'confirmPassword':
      if (excedeLimitePassword(value)) return ERROR_LIMITE_PASSWORD
      return value === form.password
        ? ''
        : 'Las contraseñas no coinciden.'

    case 'code':
      return /^\d{6}$/.test(value)
        ? ''
        : 'El código debe contener exactamente 6 números.'

    default:
      return ''
  }
}

// Restringe caracteres según el tipo de campo.
export function limpiarCampo(name, value, tipo) {
  switch (name) {
    case 'firstName':
    case 'lastName':
      return value

    case 'code':
      return value
        .replace(/\D/g, '')
        .slice(0, 6)

    case 'documentNumber':
      return tipo ? value.toUpperCase() : ''

    default:
      return value
  }
}
