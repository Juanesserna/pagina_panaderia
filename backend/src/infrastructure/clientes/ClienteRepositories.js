import { ConflictError } from '../../domain/shared/errors.js'
import { TIPO_GENERICO } from '../../domain/clientes/Cliente.js'

// Clientes en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL (tb_clientes).
// Ambos devuelven { id, nombre, tipoDocumento, numeroDocumento, generico }.

const normalizar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const ordenar = (lista) =>
  [...lista].sort((a, b) => Number(b.generico) - Number(a.generico) || a.nombre.localeCompare(b.nombre, 'es'))

export class ClienteRepositoryInMemory {
  constructor() {
    this.datos = [
      { id: 1, nombre: 'Cliente no identificado', tipoDocumento: TIPO_GENERICO, numeroDocumento: 'NN', generico: true },
      { id: 2, nombre: 'María López', tipoDocumento: 'CC', numeroDocumento: '1085822412', generico: false },
      { id: 3, nombre: 'Carlos Ruiz', tipoDocumento: 'CC', numeroDocumento: '1014942603', generico: false },
    ]
    this.siguienteId = 4
  }

  async buscar({ texto, limite }) {
    const q = normalizar(texto)
    const coinciden = this.datos.filter((c) => !q || normalizar(c.nombre).includes(q) || c.numeroDocumento.toLowerCase().includes(q))
    return ordenar(coinciden).slice(0, limite).map((c) => ({ ...c }))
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
    this.datos.push({ id, ...cliente, generico: false })
    return id
  }
}

const SELECT_CLIENTE = `
  SELECT id_cliente AS id, nombre, tipo_documento AS "tipoDocumento", numero_documento AS "numeroDocumento",
         tipo_documento = '${TIPO_GENERICO}' AS generico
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
      if (err.code === REPETIDO) throw new ConflictError(`Ya existe el cliente ${tipoDocumento} ${numeroDocumento}.`)
      throw err
    }
  }
}
