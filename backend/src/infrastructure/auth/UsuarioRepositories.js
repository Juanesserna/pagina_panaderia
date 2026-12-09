import bcrypt from 'bcryptjs'
import { ConflictError, ValidationError } from '../../domain/shared/errors.js'
import { PERMISOS_ROLES_SISTEMA, ROL_GERENTE } from '../../domain/auth/permisos.js'

// Cuentas de usuario (tb_usuarios) con su rol y su perfil (empleado o cliente).
// Forma: { id, email, passwordHash, activo, idRol, rol, rolActivo, nombre,
//          perfil: { tipo: 'Empleado' | 'Cliente', id, tipoDocumento, numeroDocumento, telefono, activo } | null }
// permisosDeRol(idRol) → { modulo: [acciones] }

const emailRepetido = () => new ConflictError('Ya existe una cuenta con ese correo.', { campo: 'email' })
const conCuenta = () => new ConflictError('Ese empleado ya tiene una cuenta de usuario.', { campo: 'numeroDocumento' })
const REPETIDO = '23505'
const errorRepetido = (err) => (err.constraint === 'ux_usuarios_email' ? emailRepetido() : conCuenta())
const nombreDeEmail = (email) => email.split('@')[0]

// ---------------------------------------------------------------------------------------------
// En memoria: pruebas y desarrollo sin base. Roles del sistema con ids 1-4, como en el script 02.
const ROLES_MEMORIA = ['Gerente', 'Panadero', 'Cliente', 'Vendedor'].map((nombre, i) => ({ id: i + 1, nombre, activo: true }))

export class UsuarioRepositoryInMemory {
  constructor(usuarios = []) {
    this.usuarios = usuarios
    this.roles = ROLES_MEMORIA.map((r) => ({ ...r }))
    this.siguienteId = usuarios.length + 1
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
    return structuredClone(PERMISOS_ROLES_SISTEMA[rol?.nombre] ?? {})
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

  async crearCuentaEmpleado({ empleado, email, passwordHash, rol }) {
    const idRol = this.roles.find((r) => r.nombre === rol)?.id
    if (!idRol) throw new ValidationError(`El rol ${rol} no existe.`)
    if (this.usuarios.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw emailRepetido()
    if (this.usuarios.some((u) => u.perfil?.tipo === 'Empleado' && u.perfil.tipoDocumento === empleado.tipoDocumento &&
      u.perfil.numeroDocumento === empleado.numeroDocumento)) throw conCuenta()
    const id = this.siguienteId++
    this.usuarios.push({
      id, email, passwordHash, activo: true, idRol, nombre: empleado.nombre,
      perfil: { tipo: 'Empleado', id, ...empleado, activo: true },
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
