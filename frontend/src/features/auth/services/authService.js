import { obtenerPrivilegiosCuentaSesion } from '../../usuarios/services/usuariosService.js'
import { clienteSesionMock } from '../mocks/sesionMockData.js'

const SESSION_KEY = 'alhorno-session'
const SESION_TIENDA = 'authenticated'
const SESION_PANEL = 'panel-demo'
export const ID_SESION_SIMULADA = 1
let revisionSesion = 0

export function getRevisionSesion() {
  return revisionSesion
}

export function notificarCambioSesion() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('alhorno-auth-change'))
}

// El login sigue siendo simulado. El flujo público no identifica a la cuenta del panel.
export function iniciarSesionSimulada({ panel = false } = {}) {
  window.sessionStorage.setItem(SESSION_KEY, panel ? SESION_PANEL : SESION_TIENDA)
  revisionSesion += 1
  notificarCambioSesion()
}

export function cerrarSesion() {
  window.sessionStorage.removeItem(SESSION_KEY)
  revisionSesion += 1
  notificarCambioSesion()
}

function sesionActual() {
  return typeof window === 'undefined' ? null : window.sessionStorage.getItem(SESSION_KEY)
}

// Estado del flujo público, consumido por checkout y Mis pedidos.
export function estaAutenticado() {
  return sesionActual() === SESION_TIENDA
}

export function getIdCuentaSesion() {
  return sesionActual() === SESION_PANEL ? ID_SESION_SIMULADA : null
}

export function suscribirAuth(callback) {
  window.addEventListener('alhorno-auth-change', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('alhorno-auth-change', callback)
    window.removeEventListener('storage', callback)
  }
}

// Lectura de privilegios para la sesión simulada del panel.
export function obtenerPrivilegiosPanel() {
  return obtenerPrivilegiosCuentaSesion()
}

// El cliente de la tienda sigue siendo el perfil de prueba del flujo público.
export function obtenerClienteActual() {
  return sesionActual() === SESION_TIENDA ? { ...clienteSesionMock } : null
}
