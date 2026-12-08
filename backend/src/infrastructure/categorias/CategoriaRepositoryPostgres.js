import { ConflictError } from '../../domain/shared/errors.js'

// Categorías en PostgreSQL (tb_categorias). Los conteos salen de tb_producto y tb_insumo.
const SELECT_CATEGORIA = `
  SELECT c.id_categoria AS id, c.nombre, c.tipo, c.estado AS activa, c.url_imagen AS "urlImagen",
         (SELECT count(*) FROM tb_producto p WHERE p.id_categoria = c.id_categoria) AS productos,
         (SELECT count(*) FROM tb_insumo   i WHERE i.id_categoria = c.id_categoria) AS insumos
  FROM tb_categorias c`

const NOMBRE_REPETIDO = '23505' // unique_violation (por si dos personas guardan el mismo nombre a la vez)
const EN_USO = '23503' // foreign_key_violation

export class CategoriaRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_CATEGORIA} ORDER BY c.nombre`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_CATEGORIA} WHERE c.id_categoria = $1`, [id])
    return rows[0] ?? null
  }

  // Sin importar mayúsculas ni espacios de más
  async buscarPorNombre(nombre) {
    const { rows } = await this.db.consulta(
      `${SELECT_CATEGORIA} WHERE lower(regexp_replace(trim(c.nombre), '\\s+', ' ', 'g')) = lower($1) LIMIT 1`,
      [nombre]
    )
    return rows[0] ?? null
  }

  async crear({ nombre, tipo, activa, urlImagen }) {
    try {
      const { rows } = await this.db.consulta(
        `INSERT INTO tb_categorias (nombre, tipo, estado, url_imagen) VALUES ($1, $2, $3, $4) RETURNING id_categoria`,
        [nombre, tipo, activa, urlImagen]
      )
      return this.buscarPorId(rows[0].id_categoria)
    } catch (err) {
      throw traducir(err, nombre)
    }
  }

  async actualizar(id, { nombre, tipo, activa, urlImagen }) {
    try {
      await this.db.consulta(
        `UPDATE tb_categorias SET nombre = $2, tipo = $3, estado = $4, url_imagen = $5 WHERE id_categoria = $1`,
        [id, nombre, tipo, activa, urlImagen]
      )
      return this.buscarPorId(id)
    } catch (err) {
      throw traducir(err, nombre)
    }
  }

  async eliminar(id) {
    try {
      await this.db.consulta('DELETE FROM tb_categorias WHERE id_categoria = $1', [id])
    } catch (err) {
      throw traducir(err)
    }
  }
}

function traducir(err, nombre) {
  if (err.code === NOMBRE_REPETIDO) return new ConflictError(`Ya existe la categoría "${nombre}"`)
  if (err.code === EN_USO) return new ConflictError('La categoría tiene productos o insumos: desactívala en lugar de eliminarla')
  return err
}
