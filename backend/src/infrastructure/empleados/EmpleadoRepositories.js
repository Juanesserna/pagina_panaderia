import { ConflictError } from '../../domain/shared/errors.js'

// Empleados en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL (tb_empleados).
// Ambos devuelven { id, nombre, tipoDocumento, numeroDocumento, telefono, activo, idUsuario }.

const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es')
const repetido = (tipo, numero) => new ConflictError(`Ya existe un empleado con el documento ${tipo} ${numero}.`, { campo: 'numeroDocumento' })
const CAMBIADO = 'El empleado cambió de estado mientras tanto. Recarga e intenta de nuevo.'

export class EmpleadoRepositoryInMemory {
  constructor() {
    this.datos = []
    this.siguienteId = 1
  }

  async listar() {
    return [...this.datos].sort(porNombre).map((e) => ({ ...e }))
  }

  async buscarPorId(id) {
    const e = this.datos.find((x) => x.id === Number(id))
    return e ? { ...e } : null
  }

  async buscarPorDocumento(tipo, numero) {
    const e = this.datos.find((x) => x.tipoDocumento === tipo && x.numeroDocumento === numero)
    return e ? { ...e } : null
  }

  async crear(empleado) {
    if (await this.buscarPorDocumento(empleado.tipoDocumento, empleado.numeroDocumento)) {
      throw repetido(empleado.tipoDocumento, empleado.numeroDocumento)
    }
    const id = this.siguienteId++
    this.datos.push({ id, ...empleado, activo: true, idUsuario: null })
    return id
  }

  async actualizar(id, { nombre, tipoDocumento, numeroDocumento, telefono }) {
    const otro = this.datos.find((e) => e.id !== id && e.tipoDocumento === tipoDocumento && e.numeroDocumento === numeroDocumento)
    if (otro) throw repetido(tipoDocumento, numeroDocumento)
    Object.assign(this.datos.find((e) => e.id === id), { nombre, tipoDocumento, numeroDocumento, telefono })
  }

  // Solo si sigue en el estado contrario (otra persona pudo cambiarlo)
  async cambiarEstado(id, activo) {
    const empleado = this.datos.find((e) => e.id === id)
    if (empleado.activo === activo) throw new ConflictError(CAMBIADO)
    empleado.activo = activo
  }
}

const SELECT_EMPLEADO = `
  SELECT id_empleado AS id, nombre, tipo_documento AS "tipoDocumento", numero_documento AS "numeroDocumento",
         telefono, estado AS activo, id_usuario AS "idUsuario"
  FROM tb_empleados`
const REPETIDO = '23505'

export class EmpleadoRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_EMPLEADO} ORDER BY nombre`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_EMPLEADO} WHERE id_empleado = $1`, [id])
    return rows[0] ?? null
  }

  async buscarPorDocumento(tipo, numero) {
    const { rows } = await this.db.consulta(`${SELECT_EMPLEADO} WHERE tipo_documento = $1 AND numero_documento = $2`, [tipo, numero])
    return rows[0] ?? null
  }

  async crear({ nombre, tipoDocumento, numeroDocumento, telefono }) {
    try {
      const { rows } = await this.db.consulta(
        `INSERT INTO tb_empleados (nombre, tipo_documento, numero_documento, telefono)
         VALUES ($1, $2, $3, $4) RETURNING id_empleado`,
        [nombre, tipoDocumento, numeroDocumento, telefono]
      )
      return rows[0].id_empleado
    } catch (err) {
      if (err.code === REPETIDO) throw repetido(tipoDocumento, numeroDocumento)
      throw err
    }
  }

  async actualizar(id, { nombre, tipoDocumento, numeroDocumento, telefono }) {
    try {
      await this.db.consulta(
        `UPDATE tb_empleados SET nombre = $2, tipo_documento = $3, numero_documento = $4, telefono = $5
         WHERE id_empleado = $1`,
        [id, nombre, tipoDocumento, numeroDocumento, telefono]
      )
    } catch (err) {
      if (err.code === REPETIDO) throw repetido(tipoDocumento, numeroDocumento)
      throw err
    }
  }

  async cambiarEstado(id, activo) {
    const { rowCount } = await this.db.consulta(
      'UPDATE tb_empleados SET estado = $2 WHERE id_empleado = $1 AND estado <> $2',
      [id, activo]
    )
    if (rowCount === 0) throw new ConflictError(CAMBIADO)
  }
}
