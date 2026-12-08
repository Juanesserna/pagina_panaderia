import { ConflictError } from '../../domain/shared/errors.js'
import { TIPO_GENERICO } from '../../domain/clientes/Cliente.js'

// Clientes en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL (tb_clientes).
// Ambos devuelven { id, nombre, tipoDocumento, numeroDocumento, generico, idUsuario }.

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es')
const ordenar = (lista) => [...lista].sort((a, b) => Number(b.generico) - Number(a.generico) || porNombre(a, b))
const repetido = (tipo, numero) => new ConflictError(`Ya existe un cliente con el documento ${tipo} ${numero}.`, { campo: 'numeroDocumento' })

export class ClienteRepositoryInMemory {
  constructor() {
    this.datos = [
      { id: 1, nombre: 'Cliente no identificado', tipoDocumento: TIPO_GENERICO, numeroDocumento: 'NN', generico: true, idUsuario: null },
      { id: 2, nombre: 'María López', tipoDocumento: 'CC', numeroDocumento: '1085822412', generico: false, idUsuario: null },
      { id: 3, nombre: 'Carlos Ruiz', tipoDocumento: 'CC', numeroDocumento: '1014942603', generico: false, idUsuario: null },
    ]
    this.siguienteId = 4
  }

  async buscar({ texto, limite }) {
    const q = normalizar(texto)
    const coinciden = this.datos.filter((c) => !q || normalizar(c.nombre).includes(q) || c.numeroDocumento.toLowerCase().includes(q))
    return ordenar(coinciden).slice(0, limite).map((c) => ({ ...c }))
  }

  // Todos menos el genérico, por nombre
  async listar() {
    return this.datos.filter((c) => !c.generico).sort(porNombre).map((c) => ({ ...c }))
  }

  async buscarPorId(id) {
    const c = this.datos.find((x) => x.id === Number(id))
    return c ? { ...c } : null
  }

  async buscarPorDocumento(tipo, numero) {
    const c = this.datos.find((x) => x.tipoDocumento === tipo && x.numeroDocumento === numero)
    return c ? { ...c } : null
  }

  async generico() {
    return { ...this.datos.find((c) => c.generico) }
  }

  async crear(cliente) {
    const id = this.siguienteId++
    this.datos.push({ id, ...cliente, generico: false, idUsuario: null })
    return id
  }

  async actualizar(id, { nombre, tipoDocumento, numeroDocumento }) {
    const otro = this.datos.find((c) => c.id !== id && c.tipoDocumento === tipoDocumento && c.numeroDocumento === numeroDocumento)
    if (otro) throw repetido(tipoDocumento, numeroDocumento)
    Object.assign(this.datos.find((c) => c.id === id), { nombre, tipoDocumento, numeroDocumento })
  }
}

const SELECT_CLIENTE = `
  SELECT id_cliente AS id, nombre, tipo_documento AS "tipoDocumento", numero_documento AS "numeroDocumento",
         tipo_documento = '${TIPO_GENERICO}' AS generico, id_usuario AS "idUsuario"
  FROM tb_clientes`
const REPETIDO = '23505'

export class ClienteRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  // Sin distinguir mayúsculas ni tildes
  async buscar({ texto, limite }) {
    const patron = `%${normalizar(texto).replace(/[\\%_]/g, '\\$&')}%`
    const { rows } = await this.db.consulta(
      `${SELECT_CLIENTE}
       WHERE translate(lower(nombre), 'áéíóúüñ', 'aeiouun') LIKE $1 OR lower(numero_documento) LIKE $1
       ORDER BY (tipo_documento = '${TIPO_GENERICO}') DESC, nombre
       LIMIT $2`,
      [patron, limite]
    )
    return rows
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_CLIENTE} WHERE tipo_documento <> '${TIPO_GENERICO}' ORDER BY nombre`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_CLIENTE} WHERE id_cliente = $1`, [id])
    return rows[0] ?? null
  }

  async buscarPorDocumento(tipo, numero) {
    const { rows } = await this.db.consulta(`${SELECT_CLIENTE} WHERE tipo_documento = $1 AND numero_documento = $2`, [tipo, numero])
    return rows[0] ?? null
  }

  async generico() {
    const { rows } = await this.db.consulta(`${SELECT_CLIENTE} WHERE tipo_documento = '${TIPO_GENERICO}'`)
    return rows[0] ?? null
  }

  async crear({ nombre, tipoDocumento, numeroDocumento }) {
    try {
      const { rows } = await this.db.consulta(
        'INSERT INTO tb_clientes (nombre, tipo_documento, numero_documento) VALUES ($1, $2, $3) RETURNING id_cliente',
        [nombre, tipoDocumento, numeroDocumento]
      )
      return rows[0].id_cliente
    } catch (err) {
      if (err.code === REPETIDO) throw repetido(tipoDocumento, numeroDocumento)
      throw err
    }
  }

  async actualizar(id, { nombre, tipoDocumento, numeroDocumento }) {
    try {
      await this.db.consulta(
        'UPDATE tb_clientes SET nombre = $2, tipo_documento = $3, numero_documento = $4 WHERE id_cliente = $1',
        [id, nombre, tipoDocumento, numeroDocumento]
      )
    } catch (err) {
      if (err.code === REPETIDO) throw repetido(tipoDocumento, numeroDocumento)
      throw err
    }
  }
}
