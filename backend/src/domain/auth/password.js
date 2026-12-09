import { ValidationError } from '../shared/errors.js'

// Las mismas reglas del formulario (frontend/src/features/auth/utils/authValidations.js).
// Máximo 72 bytes: bcrypt ignora lo que pase de ahí.
export const PASSWORD_MAX_BYTES = 72

const REGLAS = [
  [(v) => [...v].length >= 15, 'mínimo 15 caracteres'],
  [(v) => /\p{Lu}/u.test(v), 'una letra mayúscula'],
  [(v) => /\p{Ll}/u.test(v), 'una letra minúscula'],
  [(v) => /\d/.test(v), 'un número'],
  [(v) => /[\p{P}\p{S}]/u.test(v), 'un carácter especial'],
]

// Devuelve el primer requisito que falta, o null
export function errorPasswordNueva(password) {
  if (typeof password !== 'string' || !password) return 'Ingresa la contraseña.'
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) return 'La contraseña supera la longitud máxima permitida.'
  const falla = REGLAS.find(([cumple]) => !cumple(password))
  return falla ? `Requisito pendiente: ${falla[1]}.` : null
}

export function validarPasswordNueva(password, campo = 'nueva') {
  const error = errorPasswordNueva(password)
  if (error) throw new ValidationError(error, { campo })
}
