import { createHash, randomBytes, randomInt } from 'node:crypto'

// Invitaciones (enlace) y recuperación (código de 6 dígitos). En la base solo se guarda el hash.
export const TIPO_INVITACION = 'invitacion'
export const TIPO_RECUPERACION = 'recuperacion'
export const VIGENCIA_INVITACION_MS = 48 * 3600_000
export const VIGENCIA_CODIGO_MS = 15 * 60_000
export const MAX_INTENTOS_CODIGO = 5

export const hashToken = (valor) => createHash('sha256').update(String(valor)).digest('hex')
export const nuevoTokenEnlace = () => randomBytes(32).toString('base64url')
export const nuevoCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, '0')
