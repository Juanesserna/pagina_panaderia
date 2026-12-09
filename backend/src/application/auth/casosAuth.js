import bcrypt from 'bcryptjs'
import { AuthError, ValidationError } from '../../domain/shared/errors.js'
import { validarPasswordNueva } from '../../domain/auth/password.js'
import { ROL_GERENTE } from '../../domain/auth/permisos.js'
import { prepararEmpleado } from '../../domain/empleados/Empleado.js'
import { validarTelefono } from '../../domain/shared/personas.js'

const RONDAS_BCRYPT = 12
const HASH_FALSO = bcrypt.hashSync('no-existe', RONDAS_BCRYPT) // iguala tiempos: no revela si el email existe
const SESION_MS = 60_000 // cada cuánto se vuelve a leer la cuenta (desactivar corta el acceso en ≤ 1 min)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// La cuenta puede usar el sistema: activa, con contraseña, rol activo y, si es empleado, no retirado
const puedeEntrar = (u) => Boolean(u?.activo && u.passwordHash && u.rolActivo && u.perfil?.activo !== false)

export const normalizarEmail = (email) => String(email ?? '').trim().toLowerCase()

export function validarEmail(email) {
  const limpio = normalizarEmail(email)
  if (!limpio || limpio.length > 120 || !EMAIL_RE.test(limpio)) {
    throw new ValidationError('Ingresa un correo electrónico válido.', { campo: 'email' })
  }
  return limpio
}

export function crearCasosAuth({ usuarioRepository, tokenService, ahora = Date.now }) {
  const repo = usuarioRepository
  const cache = new Map()

  const olvidar = (id) => cache.delete(Number(id))

  // { id, nombre, rol, email, permisos } o null si la cuenta ya no puede entrar
  async function sesion(id) {
    const clave = Number(id)
    const guardada = cache.get(clave)
    if (guardada && guardada.vence > ahora()) return guardada.sesion
    const u = await repo.buscarPorId(clave)
    const datos = puedeEntrar(u)
      ? {
          id: u.id, nombre: u.nombre, rol: u.rol, email: u.email,
          tipoPerfil: u.perfil?.tipo ?? null, idPerfil: u.perfil?.id ?? null, // quién es: empleado o cliente
          permisos: await repo.permisosDeRol(u.idRol),
        }
      : null
    cache.set(clave, { sesion: datos, vence: ahora() + SESION_MS })
    return datos
  }

  async function exigirCuenta(id) {
    const u = await repo.buscarPorId(id)
    if (!puedeEntrar(u)) throw new AuthError('Tu cuenta no está activa.', 'SESION_INVALIDA')
    return u
  }

  const perfilDe = async (u) => ({
    id: u.id,
    nombre: u.nombre,
    email: u.email,
    rol: u.rol,
    estado: 'Activo',
    tipoPerfil: u.perfil?.tipo ?? null,
    idPerfil: u.perfil?.id ?? null,
    tipoDocumento: u.perfil?.tipoDocumento ?? null,
    documento: u.perfil?.numeroDocumento ?? null,
    telefono: u.perfil?.telefono ?? null,
    empleado: u.perfil?.tipo === 'Empleado' ? { estado: 'Activo' } : null,
    permisos: await repo.permisosDeRol(u.idRol),
  })

  return {
    sesion,
    olvidar,
    olvidarTodo: () => cache.clear(),

    async login({ email, password }) {
      const u = await repo.buscarPorEmail(normalizarEmail(email))
      const ok = await bcrypt.compare(password, u?.passwordHash ?? HASH_FALSO)
      if (!u || !ok) throw new AuthError('Correo o contraseña incorrectos.')
      // La contraseña es correcta: ya se puede decir por qué no entra
      if (!puedeEntrar(u)) throw new AuthError('Tu cuenta está inactiva. Habla con el Gerente.', 'CUENTA_INACTIVA')
      olvidar(u.id)
      return { token: tokenService.firmar(u), usuario: { id: u.id, nombre: u.nombre, rol: u.rol } }
    },

    perfil: async (id) => perfilDe(await exigirCuenta(id)),

    // Mi perfil: correo y, si es empleado, celular. El nombre y el documento los cambia el Gerente.
    async actualizarPerfil(id, { email, telefono }) {
      const u = await exigirCuenta(id)
      const cambios = {}
      if (email !== undefined) {
        const nuevo = validarEmail(email)
        if (nuevo !== u.email.toLowerCase()) cambios.email = nuevo
      }
      if (telefono !== undefined) {
        if (u.perfil?.tipo !== 'Empleado') throw new ValidationError('Solo los empleados registran celular.', { campo: 'telefono' })
        const nuevo = validarTelefono(telefono)
        if (nuevo !== u.perfil.telefono) cambios.telefono = nuevo
      }
      if (Object.keys(cambios).length === 0) throw new ValidationError('No hay cambios para guardar.')
      await repo.actualizarContacto(u.id, cambios)
      olvidar(u.id)
      return perfilDe(await repo.buscarPorId(u.id))
    },

    // 400 (no 401) si la actual está mal: no debe cerrar la sesión
    async cambiarPassword(id, { actual, nueva }) {
      const u = await exigirCuenta(id)
      if (!(await bcrypt.compare(actual, u.passwordHash))) {
        throw new ValidationError('La contraseña actual no es correcta.', { campo: 'actual' })
      }
      validarPasswordNueva(nueva)
      if (nueva === actual) throw new ValidationError('La nueva contraseña debe ser diferente a la actual.', { campo: 'nueva' })
      await repo.actualizarPassword(u.id, await bcrypt.hash(nueva, RONDAS_BCRYPT))
    },

    // Primer Gerente (npm run crear-gerente): crea o vincula el empleado y su cuenta activa
    async crearGerente({ nombre, tipoDocumento, numeroDocumento, telefono, email, password }) {
      const empleado = prepararEmpleado({ nombre, tipoDocumento, numeroDocumento, telefono })
      const correo = validarEmail(email)
      validarPasswordNueva(password, 'password')
      const passwordHash = await bcrypt.hash(password, RONDAS_BCRYPT)
      return repo.crearCuentaEmpleado({ empleado, email: correo, passwordHash, rol: ROL_GERENTE })
    },
  }
}
