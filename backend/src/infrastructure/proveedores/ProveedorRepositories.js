import { ConflictError } from '../../domain/shared/errors.js'
import { claveNit } from '../../domain/proveedores/Proveedor.js'

// Proveedores en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL (tb_proveedor).
// Ambos devuelven { id, nombre, nit, nombreContacto, telefono, email, direccion, activo, compras }.

const SEMILLA = [
  { nombre: 'Cooperativa Colanta Ltda.', nit: '890.904.478-6', nombreContacto: 'Mónica Pérez', telefono: '604 555 0105',
    email: 'ventas.colanta@ejemplo.com', direccion: 'Carrera 52 # 50-40, Copacabana, Antioquia' },
  { nombre: 'Huevos Kikes', nit: '901.234.567-2', nombreContacto: 'Jorge Valencia', telefono: '604 555 0104',
    email: 'pedidos.kikes@ejemplo.com', direccion: 'Carrera 49 # 48-16, Copacabana, Antioquia', compras: 2 },
  { nombre: 'Distri Paisa', nit: '902.345.678-3', nombreContacto: 'Andrés Cárdenas', telefono: '604 555 0110',
    email: 'contacto.distripaisa@ejemplo.com', direccion: 'Calle 49 # 53-20, Copacabana, Antioquia' },
]

const ordenar = (lista) => [...lista].sort((a, b) => a.id - b.id)

export class ProveedorRepositoryInMemory {
  constructor(semilla = SEMILLA) {
    this.datos = semilla.map((p, i) => ({ id: i + 1, activo: true, compras: 0, ...p }))
    this.siguienteId = this.datos.length + 1
  }

  async listar() {
    return ordenar(this.datos).map((p) => ({ ...p }))
  }

  async buscarPorId(id) {
    const p = this.datos.find((x) => x.id === Number(id))
    return p ? { ...p } : null
  }

  async buscarPorNit(digitosNit) {
    const p = this.datos.find((x) => claveNit(x.nit) === digitosNit)
    return p ? { ...p } : null
  }

  async crear(datos) {
    const nuevo = { id: this.siguienteId++, ...campos(datos), compras: 0 }
    this.datos.push(nuevo)
    return { ...nuevo }
  }

  async actualizar(id, datos) {
    const p = this.datos.find((x) => x.id === Number(id))
    Object.assign(p, campos(datos))
    return { ...p }
  }

  async eliminar(id) {
    this.datos = this.datos.filter((x) => x.id !== Number(id))
  }

  // Solo en memoria: en Postgres el conteo sale de tb_compras
  sumarCompra(id) {
    this.datos.find((x) => x.id === Number(id)).compras += 1
  }
}

const campos = ({ nombre, nit, nombreContacto, telefono, email, direccion, activo }) =>
  ({ nombre, nit, nombreContacto, telefono, email, direccion, activo })

const SELECT_PROVEEDOR = `
  SELECT p.id_proveedor AS id, p.nombre_empresa AS nombre, p.nit, p.nombre_contacto AS "nombreContacto",
         p.telefono, p.email, p.direccion, p.estado AS activo,
         (SELECT count(*) FROM tb_compras c WHERE c.id_proveedor = p.id_proveedor) AS compras
  FROM tb_proveedor p`

const REPETIDO = '23505'
const EN_USO = '23503'

export class ProveedorRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_PROVEEDOR} ORDER BY p.id_proveedor`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_PROVEEDOR} WHERE p.id_proveedor = $1`, [id])
    return rows[0] ?? null
  }

  async buscarPorNit(digitosNit) {
    const { rows } = await this.db.consulta(
      `${SELECT_PROVEEDOR} WHERE regexp_replace(p.nit, '\\D', '', 'g') = $1 LIMIT 1`,
      [digitosNit]
    )
    return rows[0] ?? null
  }

  async crear(datos) {
    const c = campos(datos)
    try {
      const { rows } = await this.db.consulta(
        `INSERT INTO tb_proveedor (nombre_empresa, nit, nombre_contacto, telefono, email, direccion, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id_proveedor`,
        [c.nombre, c.nit, c.nombreContacto, c.telefono, c.email, c.direccion, c.activo]
      )
      return this.buscarPorId(rows[0].id_proveedor)
    } catch (err) {
      throw traducir(err, c.nit)
    }
  }

  async actualizar(id, datos) {
    const c = campos(datos)
    try {
      await this.db.consulta(
        `UPDATE tb_proveedor SET nombre_empresa = $2, nit = $3, nombre_contacto = $4, telefono = $5,
                email = $6, direccion = $7, estado = $8
         WHERE id_proveedor = $1`,
        [id, c.nombre, c.nit, c.nombreContacto, c.telefono, c.email, c.direccion, c.activo]
      )
      return this.buscarPorId(id)
    } catch (err) {
      throw traducir(err, c.nit)
    }
  }

  async eliminar(id) {
    try {
      await this.db.consulta('DELETE FROM tb_proveedor WHERE id_proveedor = $1', [id])
    } catch (err) {
      throw traducir(err)
    }
  }
}

function traducir(err, nit) {
  if (err.code === REPETIDO) return new ConflictError(`El NIT ${nit} ya está registrado`)
  if (err.code === EN_USO) return new ConflictError('El proveedor tiene compras: desactívalo en lugar de eliminarlo')
  return err
}
