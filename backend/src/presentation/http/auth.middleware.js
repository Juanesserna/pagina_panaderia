import { AuthError, ForbiddenError } from '../../domain/shared/errors.js'
import { tienePermiso } from '../../domain/auth/permisos.js'

// Valida el JWT y que la cuenta siga activa (sesiones.sesion la relee cada minuto).
// req.usuario = { id, nombre, rol, email, tipoPerfil: 'Empleado'|'Cliente'|null, idPerfil, permisos: { modulo: [acciones] } }
export const requireAuth = (tokenService, sesiones) => async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) return next(new AuthError('Token requerido'))
  let payload
  try {
    payload = tokenService.verificar(token)
  } catch (e) {
    return next(e.name === 'TokenExpiredError' ? new AuthError('Token expirado', 'TOKEN_EXPIRED') : new AuthError('Token inválido', 'TOKEN_INVALID'))
  }
  try {
    const sesion = await sesiones.sesion(payload.sub)
    if (!sesion) return next(new AuthError('Tu cuenta no está activa.', 'SESION_INVALIDA'))
    req.usuario = sesion
    next()
  } catch (err) {
    next(err)
  }
}

// Exige alguno de los permisos dados: requirePermiso(['Ventas', 'Crear venta'], ['Pedidos', 'Crear pedido'])
export const requirePermiso = (...permisos) => (req, _res, next) =>
  permisos.some(([modulo, accion]) => tienePermiso(req.usuario?.permisos, modulo, accion))
    ? next()
    : next(new ForbiddenError())

// Atajo para un solo módulo: puede('Ventas', 'Crear venta')
export const puede = (modulo, accion) => requirePermiso([modulo, accion])
