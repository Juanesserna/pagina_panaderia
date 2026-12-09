// Cliente HTTP compartido: la ÚNICA puerta del frontend al backend.
// Cada módulo arma su archivo api/ con estas funciones y traduce los datos a lo que usan sus pantallas.
//
//   import { http } from '@shared/api/http'
//   const categorias = await http.get('/categorias')
//   await http.post('/categorias', { nombre, tipo })
//
// Errores: lanza ApiError con un mensaje listo para mostrar al usuario (el que manda el backend).
// Dirección del backend: VITE_API_URL en frontend/.env (por defecto http://localhost:3000/api).

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '')
const CLAVE_TOKEN = 'token'

export class ApiError extends Error {
  constructor(mensaje, { status = 0, code, details } = {}) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const guardarToken = (token) => localStorage.setItem(CLAVE_TOKEN, token)
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN)
const leerToken = () => localStorage.getItem(CLAVE_TOKEN)
export const hayToken = () => typeof localStorage !== 'undefined' && Boolean(leerToken())

// Se emite cuando el backend rechaza el token (vencido o cuenta desactivada): la sesión se cierra
export const EVENTO_SESION_TERMINADA = 'alhorno-sesion-terminada'

async function enviar(metodo, ruta, cuerpo) {
  const headers = { Accept: 'application/json' }
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json'
  const token = leerToken()
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Revisa que el backend esté encendido.')
  }
}

async function pedir(metodo, ruta, cuerpo) {
  const res = await enviar(metodo, ruta, cuerpo)
  // En el login, 401 es "correo o contraseña incorrectos" (mensaje del backend), no una sesión vencida
  const esLogin = ruta === '/auth/login'
  if (res.status === 401 && !esLogin && leerToken()) {
    borrarToken()
    window.dispatchEvent(new Event(EVENTO_SESION_TERMINADA))
  }
  if (res.status === 204) return null

  const datos = await res.json().catch(() => null)
  if (!res.ok) {
    // Si son errores de validación, se muestra el primero (es el más útil para el usuario)
    const detalle = Array.isArray(datos?.details) ? datos.details[0]?.mensaje : null
    const mensaje =
      res.status === 401 && !esLogin ? 'Tu sesión terminó. Vuelve a iniciar sesión.'
        : res.status === 403 ? 'No tienes permiso para hacer esto.'
          : res.status === 429 ? 'Demasiados intentos. Espera unos minutos e intenta de nuevo.'
          : res.status >= 500 ? 'Ocurrió un error en el servidor. Intenta de nuevo.'
            : detalle ?? datos?.message ?? 'No se pudo completar la acción.'
    throw new ApiError(mensaje, { status: res.status, code: datos?.code, details: datos?.details })
  }
  return datos
}

export const http = {
  get: (ruta) => pedir('GET', ruta),
  post: (ruta, cuerpo) => pedir('POST', ruta, cuerpo ?? {}),
  put: (ruta, cuerpo) => pedir('PUT', ruta, cuerpo ?? {}),
  patch: (ruta, cuerpo) => pedir('PATCH', ruta, cuerpo ?? {}),
  // El cuerpo es opcional (ej: la contraseña del administrador para confirmar)
  delete: (ruta, cuerpo) => pedir('DELETE', ruta, cuerpo),
}
