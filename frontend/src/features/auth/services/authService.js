// Sesión del panel (fase 4.9a): login real contra el backend y permisos del rol (tb_roles_permisos).
//   · iniciarSesion({ email, password }) → guarda el token y carga la cuenta (GET /auth/me)
//   · useSesion() → { estado: 'sin-sesion' | 'cargando' | 'lista' | 'error', usuario, permisos, error }
//   · puede(permisos, 'Ventas', 'Crear venta') → true / false
// Tienda (fase 4.9c): los clientes usan la misma sesión. registrarCliente crea la cuenta y entra;
// useSesionTienda() lee la cuenta del token guardado sin exigirla (la tienda es pública).
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { http, guardarToken, borrarToken, hayToken, EVENTO_SESION_TERMINADA } from '@shared/api/http'
import { PRIVILEGIOS_POR_MODULO } from '@features/roles/services/rolesService'

const EVENTO_CAMBIO = 'alhorno-auth-change'
const SIN_SESION = Object.freeze({ estado: 'sin-sesion', usuario: null, permisos: {}, error: null })

let sesion = hayToken() ? { ...SIN_SESION, estado: 'cargando' } : SIN_SESION
let solicitud = 0
let revisionSesion = 0

export function notificarCambioSesion() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_CAMBIO))
}

function fijarSesion(nueva) {
  sesion = nueva
  revisionSesion += 1
  notificarCambioSesion()
}

export const getSesion = () => sesion
export const getRevisionSesion = () => revisionSesion

export function suscribirAuth(callback) {
  window.addEventListener(EVENTO_CAMBIO, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(EVENTO_CAMBIO, callback)
    window.removeEventListener('storage', callback)
  }
}

export const useSesion = () => useSyncExternalStore(suscribirAuth, getSesion)

// Perfil de GET /auth/me → usuario del panel (sin los permisos)
function aSesion(perfil) {
  const { permisos = {}, ...usuario } = perfil
  return { estado: 'lista', usuario, permisos, error: null }
}

// Lee la cuenta del token guardado. La llaman ProtectedRoute y el login.
export async function cargarSesion() {
  if (!hayToken()) {
    fijarSesion(SIN_SESION)
    return null
  }
  const actual = ++solicitud
  if (sesion.estado !== 'lista') fijarSesion({ ...SIN_SESION, estado: 'cargando' })
  try {
    const perfil = await http.get('/auth/me')
    if (actual === solicitud) fijarSesion(aSesion(perfil))
    return sesion
  } catch (error) {
    if (actual !== solicitud) return sesion
    // 401: el token ya no sirve (http lo borró) → a iniciar sesión
    fijarSesion(error.status === 401 ? SIN_SESION : { ...SIN_SESION, estado: 'error', error: error.message })
    return sesion
  }
}

export async function iniciarSesion({ email, password }) {
  const { token } = await http.post('/auth/login', { email, password })
  guardarToken(token)
  solicitud += 1
  fijarSesion({ ...SIN_SESION, estado: 'cargando' })
  return cargarSesion()
}

export function cerrarSesion() {
  solicitud += 1
  borrarToken()
  fijarSesion(SIN_SESION)
}

// Si el backend responde 401 en cualquier pantalla (cuenta desactivada, token vencido)
if (typeof window !== 'undefined') {
  window.addEventListener(EVENTO_SESION_TERMINADA, () => {
    if (sesion.estado !== 'sin-sesion') fijarSesion(SIN_SESION)
  })
}

// Mi perfil: tras editar, la sesión toma los datos nuevos
export function actualizarUsuarioSesion(perfil) {
  if (sesion.estado === 'lista') fijarSesion(aSesion(perfil))
}

export const getIdCuentaSesion = () => (sesion.estado === 'lista' ? sesion.usuario.id : null)

// --- Permisos -----------------------------------------------------------------------------
export const puede = (permisos, modulo, accion) => Boolean(permisos?.[modulo]?.includes(accion))
export const tieneModulo = (permisos, modulo) => (permisos?.[modulo]?.length ?? 0) > 0

// En un componente: const puedeInsumos = usePuede('Insumos'); puedeInsumos('Crear')
export function usePuede(modulo) {
  const { permisos } = useSesion()
  return useCallback((accion) => puede(permisos, modulo, accion), [permisos, modulo])
}

// Pantalla de inicio: la primera de esta lista a la que tenga acceso
// (Gerente → Dashboard, Vendedor → Ventas, Panadero → Producción)
export const ORDEN_INICIO = ['Dashboard', 'Ventas', 'Producción', 'Pedidos', 'Clientes', 'Productos', 'Insumos',
  'Compras', 'Proveedores', 'Categorías', 'Empleados', 'Usuarios', 'Roles', 'Notificaciones']
export const moduloInicio = (permisos) => ORDEN_INICIO.find((m) => tieneModulo(permisos, m)) ?? null

// Privilegios en el formato del módulo Roles ({ modulo: ['buscar', 'crear', ...] }); los usan las notificaciones
let privilegiosCache = { permisos: null, valor: {} }
export function obtenerPrivilegiosPanel() {
  if (privilegiosCache.permisos !== sesion.permisos) {
    const valor = Object.fromEntries(Object.entries(sesion.permisos).map(([modulo, acciones]) => [
      modulo,
      acciones.map((nombre) => PRIVILEGIOS_POR_MODULO[modulo]?.find((p) => p.nombre === nombre)?.id).filter(Boolean),
    ]))
    privilegiosCache = { permisos: sesion.permisos, valor }
  }
  return privilegiosCache.valor
}

// --- Tienda ------------------------------------------------------------------------------------
// Cuenta de cliente: la que nació en la tienda (perfil Cliente)
export const esCuentaCliente = (usuario) => usuario?.tipoPerfil === 'Cliente'

// Registro de clientes: crea la cuenta (activa de una vez) y deja la sesión abierta.
// datos: { nombre, tipoDocumento, numeroDocumento, email, password }
export async function registrarCliente(datos) {
  const { token } = await http.post('/auth/registro', datos)
  guardarToken(token)
  solicitud += 1
  fijarSesion({ ...SIN_SESION, estado: 'cargando' })
  return cargarSesion()
}

// En la tienda: si hay un token guardado, lee la cuenta (sin mandar a iniciar sesión)
export function useSesionTienda() {
  const actual = useSesion()
  useEffect(() => {
    if (actual.estado === 'cargando') cargarSesion()
  }, [actual.estado])
  return actual
}
