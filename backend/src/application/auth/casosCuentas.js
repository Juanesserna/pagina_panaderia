import bcrypt from 'bcryptjs'
import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js'
import { validarPasswordNueva } from '../../domain/auth/password.js'
import { ROL_GERENTE } from '../../domain/auth/permisos.js'
import {
  TIPO_INVITACION, TIPO_RECUPERACION, VIGENCIA_INVITACION_MS, VIGENCIA_CODIGO_MS, MAX_INTENTOS_CODIGO,
  hashToken, nuevoTokenEnlace, nuevoCodigo,
} from '../../domain/auth/tokens.js'
import { normalizarEmail, validarEmail } from './casosAuth.js'
import { prepararCliente } from '../../domain/clientes/Cliente.js'

// Cuentas de usuario (pantalla Usuarios), invitaciones y recuperación de contraseña.
//  · Desde el panel solo se crean cuentas de empleados; las de clientes nacen en la tienda (4.9c).
//  · Una cuenta nueva queda Pendiente (inactiva, sin contraseña) hasta que el empleado abre su enlace
//    de invitación y pone su contraseña. El Gerente nunca conoce las contraseñas.
//  · Siempre debe quedar un Gerente con acceso, y nadie se desactiva ni se cambia el rol a sí mismo.
// correo.enviar({ para, asunto, texto }) → true si salió por correo (false: solo quedó en la consola).
const RONDAS_BCRYPT = 12
const ROL_CLIENTE = 'Cliente'
const ENLACE_INVALIDO = 'El enlace no es válido o ya venció. Pídele al Gerente una nueva invitación.'
const CODIGO_INVALIDO = 'El código no es válido o ya venció. Solicita uno nuevo.'

const estadoDe = (u) => (u.activo ? 'Activo' : u.passwordHash ? 'Inactivo' : 'Pendiente')

const aUsuario = (u) => ({
  id: u.id,
  email: u.email,
  idRol: u.idRol,
  rol: u.rol,
  rolActivo: u.rolActivo,
  estado: estadoDe(u),
  tipoPerfil: u.perfil?.tipo ?? null,
  idPerfil: u.perfil?.id ?? null,
  nombre: u.nombre,
  tipoDocumento: u.perfil?.tipoDocumento ?? null,
  documento: u.perfil?.numeroDocumento ?? null,
  telefono: u.perfil?.telefono ?? null,
  perfilActivo: u.perfil ? u.perfil.activo !== false : null,
})

const conAcceso = (u) => Boolean(u?.activo && u.passwordHash && u.rolActivo && u.perfil?.activo !== false)

export function crearCasosCuentas({ usuarioRepository: repo, empleadoRepository, sesiones, correo, urlApp, ahora = Date.now }) {
  const obtener = async (id) => {
    const u = await repo.buscarPorId(id)
    if (!u) throw new NotFoundError(`La cuenta ${id} no existe`)
    return u
  }

  // ¿Quitarle el acceso a u dejaría el sistema sin Gerentes?
  const esUltimoGerente = async (u) => u.rol === ROL_GERENTE && conAcceso(u) && (await repo.contarGerentesConAcceso()) <= 1

  async function rolValido(idRol, tipoPerfil) {
    const rol = await repo.buscarRol(idRol)
    if (!rol) throw new ValidationError('El rol no existe.', { campo: 'idRol' })
    if (!rol.activo) throw new ValidationError('El rol está inactivo.', { campo: 'idRol' })
    if (tipoPerfil === 'Cliente' && rol.nombre !== ROL_CLIENTE) {
      throw new ValidationError('Una cuenta de cliente solo puede tener el rol Cliente.', { campo: 'idRol' })
    }
    if (tipoPerfil !== 'Cliente' && rol.nombre === ROL_CLIENTE) {
      throw new ValidationError('El rol Cliente es solo para clientes de la tienda.', { campo: 'idRol' })
    }
    return rol
  }

  async function invitar(u) {
    const token = nuevoTokenEnlace()
    await repo.revocarTokens(u.id, TIPO_INVITACION)
    await repo.guardarToken({ idUsuario: u.id, tipo: TIPO_INVITACION, hash: hashToken(token), vence: ahora() + VIGENCIA_INVITACION_MS })
    const enlace = `${urlApp}/activar-cuenta?token=${token}`
    const correoEnviado = await correo.enviar({
      para: u.email,
      asunto: 'Activa tu cuenta de Al Horno',
      texto: `Hola, ${u.nombre}.\n\nTe crearon una cuenta en el sistema de Al Horno. Para activarla y crear tu contraseña, abre este enlace:\n\n${enlace}\n\nEl enlace vence en 48 horas y solo sirve una vez.`,
    })
    return { enlace, correoEnviado }
  }

  // Token de invitación vigente → { token, usuario }
  async function invitacionValida(token) {
    const t = token ? await repo.buscarTokenPorHash(hashToken(token), TIPO_INVITACION) : null
    if (!t || t.usado || t.revocado || new Date(t.vence).getTime() <= ahora()) throw new ValidationError(ENLACE_INVALIDO, { campo: 'token' })
    const u = await repo.buscarPorId(t.idUsuario)
    if (!u || u.passwordHash) throw new ValidationError(ENLACE_INVALIDO, { campo: 'token' })
    return { token: t, usuario: u }
  }

  // Código de recuperación: revisa vigencia e intentos; un código equivocado cuenta como intento
  async function codigoValido(email, codigo) {
    const u = await repo.buscarPorEmail(normalizarEmail(email))
    const t = u ? await repo.tokenVigente(u.id, TIPO_RECUPERACION) : null
    if (!t || new Date(t.vence).getTime() <= ahora() || t.intentos >= MAX_INTENTOS_CODIGO) {
      throw new ValidationError(CODIGO_INVALIDO, { campo: 'codigo' })
    }
    if (hashToken(String(codigo ?? '').trim()) !== t.hash) {
      await repo.sumarIntento(t.id)
      throw new ValidationError(CODIGO_INVALIDO, { campo: 'codigo' })
    }
    return { token: t, usuario: u }
  }

  return {
    listar: async () => (await repo.listar()).map(aUsuario),

    obtener: async (id) => aUsuario(await obtener(id)),

    // Empleados activos que todavía no tienen cuenta
    async empleadosDisponibles() {
      const conCuenta = new Set((await repo.listar()).filter((u) => u.perfil?.tipo === 'Empleado').map((u) => u.perfil.id))
      return (await empleadoRepository.listar())
        .filter((e) => e.activo && e.idUsuario == null && !conCuenta.has(e.id))
        .map(({ id, nombre, tipoDocumento, numeroDocumento, telefono }) => ({ id, nombre, tipoDocumento, numeroDocumento, telefono }))
    },

    async crear({ idEmpleado, email, idRol }) {
      const empleado = await empleadoRepository.buscarPorId(idEmpleado)
      if (!empleado) throw new ValidationError('El empleado no existe.', { campo: 'idEmpleado' })
      if (!empleado.activo) throw new ValidationError('El empleado está retirado.', { campo: 'idEmpleado' })
      if (empleado.idUsuario != null || await repo.buscarPorEmpleado(empleado.id)) {
        throw new ConflictError('Ese empleado ya tiene una cuenta.', { campo: 'idEmpleado' })
      }
      const correoLimpio = validarEmail(email)
      const rol = await rolValido(idRol, 'Empleado')
      const id = await repo.crearCuentaInvitada({ empleado, email: correoLimpio, idRol: rol.id })
      const u = await repo.buscarPorId(id)
      return { usuario: aUsuario(u), ...(await invitar(u)) }
    },

    async reenviarInvitacion(id) {
      const u = await obtener(id)
      if (u.passwordHash) throw new ConflictError('Esta cuenta ya está activada.')
      return invitar(u)
    },

    async actualizar(id, { email, idRol }, idActor) {
      const u = await obtener(id)
      const cambios = {}
      if (email !== undefined) {
        const nuevo = validarEmail(email)
        if (nuevo !== u.email.toLowerCase()) cambios.email = nuevo
      }
      if (idRol !== undefined && Number(idRol) !== u.idRol) {
        if (u.id === Number(idActor)) throw new ConflictError('No puedes cambiar tu propio rol.', { campo: 'idRol' })
        await rolValido(idRol, u.perfil?.tipo)
        if (await esUltimoGerente(u)) throw new ConflictError('Debe quedar al menos un Gerente con acceso.', { campo: 'idRol' })
        cambios.idRol = Number(idRol)
      }
      if (Object.keys(cambios).length === 0) throw new ValidationError('No hay cambios para guardar.')
      await repo.actualizarCuenta(u.id, cambios)
      sesiones.olvidar(u.id)
      return aUsuario(await repo.buscarPorId(u.id))
    },

    async cambiarEstado(id, { activo }, idActor) {
      const u = await obtener(id)
      if (u.activo === activo) throw new ConflictError(`La cuenta ya está ${activo ? 'activa' : 'inactiva'}. Recarga la lista.`)
      if (activo) {
        if (!u.passwordHash) throw new ConflictError('La cuenta está pendiente: se activa cuando la persona acepte su invitación.')
        if (!u.rolActivo) throw new ConflictError('Su rol está inactivo. Asígnale otro rol primero.')
        if (u.perfil?.activo === false) throw new ConflictError('El empleado está retirado. Reactívalo primero en Empleados.')
      } else {
        if (u.id === Number(idActor)) throw new ConflictError('No puedes desactivar tu propia cuenta.')
        if (await esUltimoGerente(u)) throw new ConflictError('No puedes desactivar al único Gerente con acceso.')
      }
      await repo.cambiarEstado(u.id, activo)
      sesiones.olvidar(u.id)
      return aUsuario(await repo.buscarPorId(u.id))
    },

    // ---- Público: registro de clientes en la tienda ----
    // Cuenta activa de inmediato con rol Cliente. Si un vendedor ya había registrado a esa persona
    // (mismo documento, sin cuenta), la cuenta se vincula a ese cliente.
    async registrarCliente({ nombre, tipoDocumento, numeroDocumento, email, password }) {
      const cliente = prepararCliente({ nombre, tipoDocumento, numeroDocumento })
      const correoLimpio = validarEmail(email)
      validarPasswordNueva(password, 'password')
      if (await repo.buscarPorEmail(correoLimpio)) {
        throw new ConflictError('Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.', { campo: 'email' })
      }
      const id = await repo.crearCuentaCliente({ cliente, email: correoLimpio, passwordHash: await bcrypt.hash(password, RONDAS_BCRYPT) })
      return aUsuario(await repo.buscarPorId(id))
    },

    // ---- Públicos: invitación ----
    async verificarInvitacion({ token }) {
      const { usuario } = await invitacionValida(token)
      return { nombre: usuario.nombre, email: usuario.email }
    },

    async aceptarInvitacion({ token, password }) {
      const { token: t } = await invitacionValida(token)
      validarPasswordNueva(password, 'password')
      const ok = await repo.usarTokenYPonerPassword(t.id, { passwordHash: await bcrypt.hash(password, RONDAS_BCRYPT), activar: true })
      if (!ok) throw new ValidationError(ENLACE_INVALIDO, { campo: 'token' })
      sesiones.olvidar(t.idUsuario)
    },

    // ---- Públicos: recuperar contraseña ----
    // La respuesta no dice si el correo existe. Solo cuentas ya activadas (las pendientes usan su invitación).
    async solicitarRecuperacion({ email }) {
      const u = await repo.buscarPorEmail(normalizarEmail(email))
      if (!conAcceso(u)) return
      const codigo = nuevoCodigo()
      await repo.revocarTokens(u.id, TIPO_RECUPERACION)
      await repo.guardarToken({ idUsuario: u.id, tipo: TIPO_RECUPERACION, hash: hashToken(codigo), vence: ahora() + VIGENCIA_CODIGO_MS })
      await correo.enviar({
        para: u.email,
        asunto: 'Código para recuperar tu contraseña de Al Horno',
        texto: `Hola, ${u.nombre}.\n\nTu código para crear una nueva contraseña es: ${codigo}\n\nVence en 15 minutos. Si no lo pediste, ignora este correo: tu contraseña sigue igual.`,
      })
    },

    async verificarCodigo({ email, codigo }) {
      await codigoValido(email, codigo)
    },

    async restablecerPassword({ email, codigo, password }) {
      const { token: t, usuario } = await codigoValido(email, codigo)
      validarPasswordNueva(password, 'password')
      const ok = await repo.usarTokenYPonerPassword(t.id, { passwordHash: await bcrypt.hash(password, RONDAS_BCRYPT), activar: false })
      if (!ok) throw new ValidationError(CODIGO_INVALIDO, { campo: 'codigo' })
      sesiones.olvidar(usuario.id)
    },
  }
}
