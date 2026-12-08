import { clienteSesionMock } from '../mocks/sesionMockData'

const SESSION_KEY = 'alhorno-session'

export function iniciarSesionSimulada() {
  sessionStorage.setItem(SESSION_KEY, 'authenticated')
  window.dispatchEvent(new Event('alhorno-auth-change'))
}

export function cerrarSesion() {
  sessionStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('alhorno-auth-change'))
}

export function estaAutenticado() {
  return sessionStorage.getItem(SESSION_KEY) === 'authenticated'
}

export function suscribirAuth(callback) {
  window.addEventListener('alhorno-auth-change', callback)
  window.addEventListener('storage', callback)

  return () => {
    window.removeEventListener('alhorno-auth-change', callback)
    window.removeEventListener('storage', callback)
  }
}

// Privilegios del empleado con sesión en el panel ({ módulo: [acciones] }, como en Roles).
// TEMPORAL: sin login real no se sabe quién entró; null = se trata como Gerente (ve todo).
// Con el login real saldrán del token.
export function obtenerPrivilegiosPanel() {
  return null
}

// Cliente con sesión iniciada en la página pública (null si no hay sesión).
// TEMPORAL: devuelve un cliente de ejemplo; con el login real saldrá del token.
export function obtenerClienteActual() {
  return estaAutenticado() ? { ...clienteSesionMock } : null
}
