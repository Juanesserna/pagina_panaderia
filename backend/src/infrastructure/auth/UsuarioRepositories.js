import bcrypt from 'bcryptjs'
import { ConflictError, ValidationError } from '../../domain/shared/errors.js'
import { CATALOGO_PERMISOS, PERMISOS_ROLES_SISTEMA, ROL_GERENTE } from '../../domain/auth/permisos.js'

// Cuentas de usuario (tb_usuarios) con su rol y su perfil (empleado o cliente).
// Forma: { id, email, passwordHash, activo, idRol, rol, rolActivo, nombre,
//          perfil: { tipo: 'Empleado' | 'Cliente', id, tipoDocumento, numeroDocumento, telefono, activo } | null }
// permisosDeRol(idRol) → { modulo: [acciones] }
// Cuentas (4.9b): listar · buscarPorEmpleado · crearCuentaInvitada · actualizarCuenta · contarGerentesConAcceso
// Roles: catalogoPermisos · listarRoles · buscarRol · buscarRolPorNombre · crearRol · actualizarRol
//        · cambiarEstadoRol · eliminarRol
// Tokens (invitación y recuperación; solo el hash): guardarToken · revocarTokens · buscarTokenPorHash
//        · tokenVigente · sumarIntento · usarTokenYPonerPassword

const emailRepetido = () => new ConflictError('Ya existe una cuenta con ese correo.', { campo: 'email' })
const conCuenta = () => new ConflictError('Ese empleado ya tiene una cuenta de usuario.', { campo: 'numeroDocumento' })
const clienteConCuenta = () => new ConflictError('Ya existe una cuenta con ese documento. Inicia sesión o recupera tu contraseña.', { campo: 'numeroDocumento' })
const REPETIDO = '23505'
const errorRepetido = (err) => (err.constraint === 'ux_usuarios_email' ? emailRepetido() : conCuenta())
const nombreDeEmail = (email) => email.split('@')[0]
const rolRepetido = () => new ConflictError('Ya existe un rol con ese nombre.', { campo: 'nombre' })
const claveNombre = (n) => String(n).trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
// Puede entrar al sistema (igual que en casosAuth): activa, con contraseña, rol activo y perfil no retirado
const conAcceso = (u) => Boolean(u.activo && u.passwordHash && u.rolActivo && u.perfil?.activo !== false)

// ---------------------------------------------------------------------------------------------
// En memoria: pruebas y desarrollo sin base. Roles del sistema con ids 1-4, como en el script 02.
const ROLES_MEMORIA = ['Gerente', 'Panadero', 'Cliente', 'Vendedor'].map((nombre, i) => ({ id: i + 1, nombre, activo: true }))

export class UsuarioRepositoryInMemory {
  constructor(usuarios = []) {
    this.usuarios = usuarios
    this.roles = ROLES_MEMORIA.map((r) => ({ ...r, permisos: structuredClone(PERMISOS_ROLES_SISTEMA[r.nombre]) }))
    this.siguienteId = usuarios.length + 1
    this.siguienteIdRol = this.roles.length + 1
    this.tokens = []
    this.siguienteIdToken = 1
  }

  // Solo para desarrollo sin base y pruebas: un Gerente con SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
  static async conAdminSemilla({ email, password }) {
    const repo = new UsuarioRepositoryInMemory()
    if (email && password) {
      await repo.crearCuentaEmpleado({
        empleado: { nombre: 'Administrador', tipoDocumento: 'CC', numeroDocumento: '1000000001', telefono: '3000000001' },
        email, passwordHash: await bcrypt.hash(password, 12), rol: ROL_GERENTE,
      })
    }
    return repo
  }

  #completo(u) {
    if (!u) return null
    const rol = this.roles.find((r) => r.id === u.idRol)
    return { ...u, rol: rol.nombre, rolActivo: rol.activo, perfil: u.perfil ? { ...u.perfil } : null }
  }

  async buscarPorEmail(email) {
    const buscado = String(email).toLowerCase()
    return this.#completo(this.usuarios.find((u) => u.email.toLowerCase() === buscado))
  }

  async buscarPorId(id) {
    return this.#completo(this.usuarios.find((u) => u.id === Number(id)))
  }

  async permisosDeRol(idRol) {
    const rol = this.roles.find((r) => r.id === Number(idRol))
    return structuredClone(rol?.permisos ?? {})
  }

  // ---- Cuentas ----
  async listar() {
    return this.usuarios.map((u) => this.#completo(u))
  }

  async buscarPorEmpleado(idEmpleado) {
    return this.#completo(this.usuarios.find((u) => u.perfil?.tipo === 'Empleado' && u.perfil.id === Number(idEmpleado)))
  }

  // Cuenta pendiente (inactiva y sin contraseña) para un empleado que aún no tiene cuenta
  async crearCuentaInvitada({ empleado, email, idRol }) {
    if (this.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
    if (await this.buscarPorEmpleado(empleado.id)) throw conCuenta()
    const id = this.siguienteId++
    this.usuarios.push({
      id, email, passwordHash: null, activo: false, idRol: Number(idRol), nombre: empleado.nombre,
      perfil: { tipo: 'Empleado', id: empleado.id, nombre: empleado.nombre, tipoDocumento: empleado.tipoDocumento,
        numeroDocumento: empleado.numeroDocumento, telefono: empleado.telefono, activo: empleado.activo },
    })
    return id
  }

  async actualizarCuenta(id, { email, idRol }) {
    const u = this.usuarios.find((x) => x.id === Number(id))
    if (email !== undefined) {
      if (this.usuarios.some((x) => x.id !== u.id && x.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
      u.email = email
    }
    if (idRol !== undefined) u.idRol = Number(idRol)
  }

  async contarGerentesConAcceso() {
    return this.usuarios.map((u) => this.#completo(u)).filter((u) => u.rol === ROL_GERENTE && conAcceso(u)).length
  }

  // ---- Roles ----
  async catalogoPermisos() {
    return structuredClone(CATALOGO_PERMISOS)
  }

  #rolCompleto(r) {
    if (!r) return null
    const asignados = this.usuarios.filter((u) => u.idRol === r.id)
    return { id: r.id, nombre: r.nombre, activo: r.activo, permisos: structuredClone(r.permisos),
      usuariosAsignados: asignados.length, usuariosActivos: asignados.filter((u) => u.activo).length }
  }

  async listarRoles() {
    return this.roles.map((r) => this.#rolCompleto(r))
  }

  async buscarRol(id) {
    return this.#rolCompleto(this.roles.find((r) => r.id === Number(id)))
  }

  async buscarRolPorNombre(nombre) {
    return this.#rolCompleto(this.roles.find((r) => claveNombre(r.nombre) === claveNombre(nombre)))
  }

  async crearRol({ nombre, permisos }) {
    if (await this.buscarRolPorNombre(nombre)) throw rolRepetido()
    const id = this.siguienteIdRol++
    this.roles.push({ id, nombre, activo: true, permisos: structuredClone(permisos) })
    return id
  }

  async actualizarRol(id, { nombre, permisos }) {
    const rol = this.roles.find((r) => r.id === Number(id))
    if (nombre !== undefined) {
      if (this.roles.some((r) => r.id !== rol.id && claveNombre(r.nombre) === claveNombre(nombre))) throw rolRepetido()
      rol.nombre = nombre
    }
    if (permisos !== undefined) rol.permisos = structuredClone(permisos)
  }

  async cambiarEstadoRol(id, activo) {
    this.roles.find((r) => r.id === Number(id)).activo = activo
  }

  async eliminarRol(id) {
    this.roles = this.roles.filter((r) => r.id !== Number(id))
  }

  // ---- Tokens ----
  async guardarToken({ idUsuario, tipo, hash, vence }) {
    this.tokens.push({ id: this.siguienteIdToken++, idUsuario: Number(idUsuario), tipo, hash, vence: new Date(vence),
      usado: null, revocado: null, intentos: 0, creado: new Date() })
  }

  async revocarTokens(idUsuario, tipo) {
    for (const t of this.tokens) {
      if (t.idUsuario === Number(idUsuario) && t.tipo === tipo && !t.usado && !t.revocado) t.revocado = new Date()
    }
  }

  async buscarTokenPorHash(hash, tipo) {
    const t = this.tokens.find((x) => x.hash === hash && x.tipo === tipo)
    return t ? { ...t } : null
  }

  // El último sin usar ni revocar (la vigencia la revisa el caso de uso)
  async tokenVigente(idUsuario, tipo) {
    const t = this.tokens.filter((x) => x.idUsuario === Number(idUsuario) && x.tipo === tipo && !x.usado && !x.revocado).at(-1)
    return t ? { ...t } : null
  }

  async sumarIntento(idToken) {
    this.tokens.find((t) => t.id === idToken).intentos++
  }

  // Marca el token como usado y pone la contraseña (y activa la cuenta). false si ya se había usado.
  async usarTokenYPonerPassword(idToken, { passwordHash, activar }) {
    const t = this.tokens.find((x) => x.id === idToken)
    if (!t || t.usado || t.revocado) return false
    t.usado = new Date()
    const u = this.usuarios.find((x) => x.id === t.idUsuario)
    u.passwordHash = passwordHash
    if (activar) u.activo = true
    return true
  }

  async actualizarPassword(id, passwordHash) {
    this.usuarios.find((u) => u.id === Number(id)).passwordHash = passwordHash
  }

  async actualizarContacto(id, { email, telefono }) {
    const usuario = this.usuarios.find((u) => u.id === Number(id))
    if (email !== undefined) {
      if (this.usuarios.some((u) => u.id !== usuario.id && u.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
      usuario.email = email
    }
    if (telefono !== undefined && usuario.perfil?.tipo === 'Empleado') usuario.perfil.telefono = telefono
  }

  // Pruebas: activar / desactivar la cuenta
  async cambiarEstado(id, activo) {
    this.usuarios.find((u) => u.id === Number(id)).activo = activo
  }

  // Registro en la tienda: cuenta activa con rol Cliente. Si el cliente ya existe (mismo documento) y no
  // tiene cuenta, se vincula; si no, se crea. En memoria los clientes viven en this.clientes (lo asigna el contenedor).
  async crearCuentaCliente({ cliente, email, passwordHash }) {
    if (this.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
    const clientes = this.clientes?.datos ?? []
    let registro = clientes.find((c) => c.tipoDocumento === cliente.tipoDocumento && c.numeroDocumento === cliente.numeroDocumento)
    if (registro?.idUsuario != null) throw clienteConCuenta()
    const id = this.siguienteId++
    if (!registro) {
      registro = { id: this.clientes ? this.clientes.siguienteId++ : -id, ...cliente, generico: false, idUsuario: null }
      clientes.push(registro)
    }
    registro.idUsuario = id
    this.usuarios.push({
      id, email, passwordHash, activo: true, idRol: this.roles.find((r) => r.nombre === 'Cliente').id, nombre: registro.nombre,
      perfil: { tipo: 'Cliente', id: registro.id, nombre: registro.nombre, tipoDocumento: registro.tipoDocumento,
        numeroDocumento: registro.numeroDocumento, telefono: null, activo: true },
    })
    return id
  }

  async crearCuentaEmpleado({ empleado, email, passwordHash, rol }) {
    const idRol = this.roles.find((r) => r.nombre === rol)?.id
    if (!idRol) throw new ValidationError(`El rol ${rol} no existe.`)
    if (this.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
    if (this.usuarios.some((u) => u.perfil?.tipo === 'Empleado' && u.perfil.tipoDocumento === empleado.tipoDocumento &&
      u.perfil.numeroDocumento === empleado.numeroDocumento)) throw conCuenta()
    const id = this.siguienteId++
    this.usuarios.push({
      id, email, passwordHash, activo: true, idRol, nombre: empleado.nombre,
      perfil: { tipo: 'Empleado', id: empleado.id ?? -id, ...empleado, activo: true },
    })
    return id
  }
}

// ---------------------------------------------------------------------------------------------
const SELECT_USUARIO = `
  SELECT u.id_usuario AS id, u.email, u.password_hash AS "passwordHash", u.estado AS activo,
         r.id_rol AS "idRol", r.nombre AS rol, r.estado AS "rolActivo",
         e.id_empleado AS "idEmpleado", e.nombre AS "nombreEmpleado", e.tipo_documento AS "docEmpleado",
         e.numero_documento AS "numEmpleado", e.telefono, e.estado AS "empleadoActivo",
         c.id_cliente AS "idCliente", c.nombre AS "nombreCliente", c.tipo_documento AS "docCliente",
         c.numero_documento AS "numCliente"
  FROM tb_usuarios u
  JOIN tb_roles r ON r.id_rol = u.id_rol
  LEFT JOIN tb_empleados e ON e.id_usuario = u.id_usuario
  LEFT JOIN tb_clientes c ON c.id_usuario = u.id_usuario`

function aUsuario(f) {
  if (!f) return null
  const perfil = f.idEmpleado != null
    ? { tipo: 'Empleado', id: f.idEmpleado, nombre: f.nombreEmpleado, tipoDocumento: f.docEmpleado,
      numeroDocumento: f.numEmpleado, telefono: f.telefono, activo: f.empleadoActivo }
    : f.idCliente != null
      ? { tipo: 'Cliente', id: f.idCliente, nombre: f.nombreCliente, tipoDocumento: f.docCliente,
        numeroDocumento: f.numCliente, telefono: null, activo: true }
      : null
  return {
    id: f.id, email: f.email, passwordHash: f.passwordHash, activo: f.activo,
    idRol: f.idRol, rol: f.rol, rolActivo: f.rolActivo,
    nombre: perfil?.nombre ?? nombreDeEmail(f.email), perfil,
  }
}

export class UsuarioRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async buscarPorEmail(email) {
    const { rows } = await this.db.consulta(`${SELECT_USUARIO} WHERE lower(u.email) = lower($1)`, [email])
    return aUsuario(rows[0])
  }

  async buscarPorId(id) {
    if (!Number.isInteger(Number(id))) return null
    const { rows } = await this.db.consulta(`${SELECT_USUARIO} WHERE u.id_usuario = $1`, [Number(id)])
    return aUsuario(rows[0])
  }

  async permisosDeRol(idRol) {
    const { rows } = await this.db.consulta(
      `SELECT p.modulo, p.descripcion FROM tb_roles_permisos rp JOIN tb_permisos p ON p.id_permiso = rp.id_permiso
       WHERE rp.id_rol = $1 ORDER BY p.id_permiso`,
      [idRol]
    )
    const permisos = {}
    for (const { modulo, descripcion } of rows) (permisos[modulo] ??= []).push(descripcion)
    return permisos
  }

  async actualizarPassword(id, passwordHash) {
    await this.db.consulta('UPDATE tb_usuarios SET password_hash = $2 WHERE id_usuario = $1', [id, passwordHash])
  }

  // ---- Cuentas ----
  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_USUARIO} ORDER BY u.id_usuario`)
    return rows.map(aUsuario)
  }

  async buscarPorEmpleado(idEmpleado) {
    const { rows } = await this.db.consulta(`${SELECT_USUARIO} WHERE e.id_empleado = $1`, [Number(idEmpleado)])
    return aUsuario(rows[0])
  }

  async crearCuentaInvitada({ empleado, email, idRol }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query(
          'INSERT INTO tb_usuarios (email, password_hash, estado, id_rol) VALUES ($1, NULL, false, $2) RETURNING id_usuario',
          [email, idRol]
        )
        const idUsuario = rows[0].id_usuario
        const { rowCount } = await tx.query(
          'UPDATE tb_empleados SET id_usuario = $2 WHERE id_empleado = $1 AND id_usuario IS NULL', [empleado.id, idUsuario]
        )
        if (rowCount === 0) throw conCuenta()
        return idUsuario
      })
    } catch (err) {
      if (err.code === REPETIDO) throw errorRepetido(err)
      throw err
    }
  }

  async actualizarCuenta(id, { email, idRol }) {
    try {
      if (email !== undefined) await this.db.consulta('UPDATE tb_usuarios SET email = $2 WHERE id_usuario = $1', [id, email])
      if (idRol !== undefined) await this.db.consulta('UPDATE tb_usuarios SET id_rol = $2 WHERE id_usuario = $1', [id, idRol])
    } catch (err) {
      if (err.code === REPETIDO) throw emailRepetido()
      throw err
    }
  }

  async contarGerentesConAcceso() {
    const { rows } = await this.db.consulta(
      `SELECT count(*)::int AS n FROM tb_usuarios u
       JOIN tb_roles r ON r.id_rol = u.id_rol
       LEFT JOIN tb_empleados e ON e.id_usuario = u.id_usuario
       WHERE r.nombre = $1 AND r.estado AND u.estado AND u.password_hash IS NOT NULL AND COALESCE(e.estado, true)`,
      [ROL_GERENTE]
    )
    return rows[0].n
  }

  // ---- Roles ----
  async catalogoPermisos() {
    const { rows } = await this.db.consulta('SELECT modulo, descripcion FROM tb_permisos ORDER BY id_permiso')
    const catalogo = {}
    for (const { modulo, descripcion } of rows) (catalogo[modulo] ??= []).push(descripcion)
    return catalogo
  }

  async #roles(where = '', params = []) {
    const { rows } = await this.db.consulta(
      `SELECT r.id_rol AS id, r.nombre, r.estado AS activo,
              (SELECT count(*)::int FROM tb_usuarios u WHERE u.id_rol = r.id_rol) AS "usuariosAsignados",
              (SELECT count(*)::int FROM tb_usuarios u WHERE u.id_rol = r.id_rol AND u.estado) AS "usuariosActivos",
              COALESCE((SELECT json_agg(json_build_array(p.modulo, p.descripcion) ORDER BY p.id_permiso)
                        FROM tb_roles_permisos rp JOIN tb_permisos p ON p.id_permiso = rp.id_permiso
                        WHERE rp.id_rol = r.id_rol), '[]'::json) AS pares
       FROM tb_roles r ${where} ORDER BY r.id_rol`,
      params
    )
    return rows.map(({ pares, ...r }) => {
      const permisos = {}
      for (const [modulo, accion] of pares) (permisos[modulo] ??= []).push(accion)
      return { ...r, permisos }
    })
  }

  listarRoles() {
    return this.#roles()
  }

  async buscarRol(id) {
    if (!Number.isInteger(Number(id))) return null
    return (await this.#roles('WHERE r.id_rol = $1', [Number(id)]))[0] ?? null
  }

  async buscarRolPorNombre(nombre) {
    return (await this.#roles(`WHERE lower(regexp_replace(trim(r.nombre), '\\s+', ' ', 'g')) = $1`, [claveNombre(nombre)]))[0] ?? null
  }

  async #guardarPermisos(tx, idRol, permisos) {
    await tx.query('DELETE FROM tb_roles_permisos WHERE id_rol = $1', [idRol])
    const modulos = []
    const acciones = []
    for (const [modulo, lista] of Object.entries(permisos)) for (const a of lista) { modulos.push(modulo); acciones.push(a) }
    await tx.query(
      `INSERT INTO tb_roles_permisos (id_rol, id_permiso)
       SELECT $1, p.id_permiso FROM tb_permisos p
       JOIN unnest($2::text[], $3::text[]) AS x(modulo, accion) ON x.modulo = p.modulo AND x.accion = p.descripcion`,
      [idRol, modulos, acciones]
    )
  }

  async crearRol({ nombre, permisos }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query('INSERT INTO tb_roles (nombre, estado) VALUES ($1, true) RETURNING id_rol', [nombre])
        await this.#guardarPermisos(tx, rows[0].id_rol, permisos)
        return rows[0].id_rol
      })
    } catch (err) {
      if (err.code === REPETIDO) throw rolRepetido()
      throw err
    }
  }

  async actualizarRol(id, { nombre, permisos }) {
    try {
      await this.db.conTransaccion(async (tx) => {
        if (nombre !== undefined) await tx.query('UPDATE tb_roles SET nombre = $2 WHERE id_rol = $1', [id, nombre])
        if (permisos !== undefined) await this.#guardarPermisos(tx, id, permisos)
      })
    } catch (err) {
      if (err.code === REPETIDO) throw rolRepetido()
      throw err
    }
  }

  async cambiarEstadoRol(id, activo) {
    await this.db.consulta('UPDATE tb_roles SET estado = $2 WHERE id_rol = $1', [id, activo])
  }

  async eliminarRol(id) {
    await this.db.consulta('DELETE FROM tb_roles WHERE id_rol = $1', [id])
  }

  // ---- Tokens ----
  async guardarToken({ idUsuario, tipo, hash, vence }) {
    await this.db.consulta(
      `INSERT INTO tb_tokens_autenticacion (id_usuario, token_hash, tipo, fecha_expiracion) VALUES ($1, $2, $3, $4)`,
      [idUsuario, hash, tipo, new Date(vence)]
    )
  }

  async revocarTokens(idUsuario, tipo) {
    await this.db.consulta(
      `UPDATE tb_tokens_autenticacion SET fecha_revocacion = now()
       WHERE id_usuario = $1 AND tipo = $2 AND fecha_uso IS NULL AND fecha_revocacion IS NULL`,
      [idUsuario, tipo]
    )
  }

  static #aToken(f) {
    return f ? { id: f.id_token, idUsuario: f.id_usuario, tipo: f.tipo, hash: f.token_hash, vence: f.fecha_expiracion,
      usado: f.fecha_uso, revocado: f.fecha_revocacion, intentos: f.intentos, creado: f.fecha_creacion } : null
  }

  async buscarTokenPorHash(hash, tipo) {
    const { rows } = await this.db.consulta('SELECT * FROM tb_tokens_autenticacion WHERE token_hash = $1 AND tipo = $2', [hash, tipo])
    return UsuarioRepositoryPostgres.#aToken(rows[0])
  }

  async tokenVigente(idUsuario, tipo) {
    const { rows } = await this.db.consulta(
      `SELECT * FROM tb_tokens_autenticacion WHERE id_usuario = $1 AND tipo = $2 AND fecha_uso IS NULL
       AND fecha_revocacion IS NULL ORDER BY id_token DESC LIMIT 1`,
      [idUsuario, tipo]
    )
    return UsuarioRepositoryPostgres.#aToken(rows[0])
  }

  async sumarIntento(idToken) {
    await this.db.consulta('UPDATE tb_tokens_autenticacion SET intentos = intentos + 1 WHERE id_token = $1', [idToken])
  }

  async usarTokenYPonerPassword(idToken, { passwordHash, activar }) {
    return this.db.conTransaccion(async (tx) => {
      const { rows } = await tx.query(
        `UPDATE tb_tokens_autenticacion SET fecha_uso = now()
         WHERE id_token = $1 AND fecha_uso IS NULL AND fecha_revocacion IS NULL RETURNING id_usuario`,
        [idToken]
      )
      if (!rows[0]) return false
      await tx.query(
        `UPDATE tb_usuarios SET password_hash = $2, estado = CASE WHEN $3 THEN true ELSE estado END WHERE id_usuario = $1`,
        [rows[0].id_usuario, passwordHash, activar]
      )
      return true
    })
  }

  async actualizarContacto(id, { email, telefono }) {
    try {
      await this.db.conTransaccion(async (tx) => {
        if (email !== undefined) await tx.query('UPDATE tb_usuarios SET email = $2 WHERE id_usuario = $1', [id, email])
        if (telefono !== undefined) await tx.query('UPDATE tb_empleados SET telefono = $2 WHERE id_usuario = $1', [id, telefono])
      })
    } catch (err) {
      if (err.code === REPETIDO) throw emailRepetido()
      throw err
    }
  }

  async cambiarEstado(id, activo) {
    await this.db.consulta('UPDATE tb_usuarios SET estado = $2 WHERE id_usuario = $1', [id, activo])
  }

  // Registro en la tienda: cuenta activa con rol Cliente, vinculada al cliente con ese documento
  // (si existe y no tiene cuenta) o a uno nuevo. Todo o nada.
  async crearCuentaCliente({ cliente, email, passwordHash }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query(
          `INSERT INTO tb_usuarios (email, password_hash, estado, id_rol)
           SELECT $1, $2, true, id_rol FROM tb_roles WHERE nombre = 'Cliente' RETURNING id_usuario`,
          [email, passwordHash]
        )
        const idUsuario = rows[0].id_usuario
        const { rows: existentes } = await tx.query(
          'SELECT id_cliente, id_usuario FROM tb_clientes WHERE tipo_documento = $1 AND numero_documento = $2 FOR UPDATE',
          [cliente.tipoDocumento, cliente.numeroDocumento]
        )
        if (existentes[0]?.id_usuario != null) throw clienteConCuenta()
        if (existentes[0]) {
          await tx.query('UPDATE tb_clientes SET id_usuario = $2 WHERE id_cliente = $1', [existentes[0].id_cliente, idUsuario])
        } else {
          await tx.query(
            'INSERT INTO tb_clientes (nombre, tipo_documento, numero_documento, id_usuario) VALUES ($1, $2, $3, $4)',
            [cliente.nombre, cliente.tipoDocumento, cliente.numeroDocumento, idUsuario]
          )
        }
        return idUsuario
      })
    } catch (err) {
      if (err.code === REPETIDO) throw String(err.constraint).includes('email') ? emailRepetido() : clienteConCuenta()
      throw err
    }
  }

  // Cuenta activa vinculada a un empleado. Si el empleado ya existe (mismo documento) y no tiene
  // cuenta, se vincula y se reactiva; si no existe, se crea. Todo o nada.
  async crearCuentaEmpleado({ empleado, email, passwordHash, rol }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows: roles } = await tx.query('SELECT id_rol FROM tb_roles WHERE nombre = $1', [rol])
        if (!roles[0]) throw new ValidationError(`El rol ${rol} no existe.`)
        const { rows } = await tx.query(
          'INSERT INTO tb_usuarios (email, password_hash, estado, id_rol) VALUES ($1, $2, true, $3) RETURNING id_usuario',
          [email, passwordHash, roles[0].id_rol]
        )
        const idUsuario = rows[0].id_usuario
        const { rows: existentes } = await tx.query(
          'SELECT id_empleado, id_usuario FROM tb_empleados WHERE tipo_documento = $1 AND numero_documento = $2 FOR UPDATE',
          [empleado.tipoDocumento, empleado.numeroDocumento]
        )
        if (existentes[0]?.id_usuario != null) throw conCuenta()
        if (existentes[0]) {
          await tx.query('UPDATE tb_empleados SET id_usuario = $2, estado = true WHERE id_empleado = $1', [existentes[0].id_empleado, idUsuario])
        } else {
          await tx.query(
            `INSERT INTO tb_empleados (nombre, tipo_documento, numero_documento, telefono, id_usuario)
             VALUES ($1, $2, $3, $4, $5)`,
            [empleado.nombre, empleado.tipoDocumento, empleado.numeroDocumento, empleado.telefono, idUsuario]
          )
        }
        return idUsuario
      })
    } catch (err) {
      if (err.code === REPETIDO) throw errorRepetido(err)
      throw err
    }
  }
}
