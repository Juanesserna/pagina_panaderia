// Acceso sin sesión: activar la cuenta con la invitación y recuperar la contraseña con un código.
// Los errores llegan como ApiError con el mensaje del backend, listo para mostrar.
import { http } from '@shared/api/http'

// Invitación (enlace /activar-cuenta?token=...)
export const verificarInvitacion = (token) => http.post('/auth/invitacion/verificar', { token })
export const aceptarInvitacion = (token, password) => http.post('/auth/invitacion/aceptar', { token, password })

// Recuperar contraseña: el backend responde igual exista o no el correo
export const solicitarCodigo = (email) => http.post('/auth/recuperar', { email })
export const verificarCodigo = (email, codigo) => http.post('/auth/recuperar/verificar', { email, codigo })
export const restablecerPassword = (email, codigo, password) =>
  http.post('/auth/recuperar/restablecer', { email, codigo, password })
