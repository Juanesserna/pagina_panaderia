// Notificaciones: en memoria (pruebas sin base) y en PostgreSQL. Ambos cumplen:
//   crear({ tipo, descripcion, idVenta?, idInsumo?, idProducto?, idOrden?, idCompra?, fecha }) → id
//   listar({ idUsuario, limite }) → [{ id, tipo, descripcion, fecha, leida, idVenta, idInsumo, idProducto, idOrden, idCompra }]
//     (más recientes primero; "leida" es la de ese usuario)
//   marcar(ids, idUsuario, leida) · sincronizarAlertas(claves) → claves nuevas · limpiar(antesDe)
const iso = (f) => (f ? new Date(f).toISOString() : null)
const REFERENCIAS = ['idVenta', 'idInsumo', 'idProducto', 'idOrden', 'idCompra']

export class NotificacionRepositoryInMemory {
  constructor() {
    this.datos = []
    this.leidas = new Set() // `${idNotificacion}:${idUsuario}`
    this.alertas = new Set()
    this.siguienteId = 1
  }

  async crear({ tipo, descripcion, fecha, ...refs }) {
    const id = this.siguienteId++
    this.datos.push({
      id, tipo, descripcion, fecha: iso(fecha), ...Object.fromEntries(REFERENCIAS.map((r) => [r, refs[r] ?? null])),
    })
    return id
  }

  async listar({ idUsuario, limite = 300 }) {
    return [...this.datos]
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
      .slice(0, limite)
      .map((n) => ({ ...n, leida: this.leidas.has(`${n.id}:${idUsuario}`) }))
  }

  async marcar(ids, idUsuario, leida) {
    for (const id of ids) {
      if (leida) this.leidas.add(`${id}:${idUsuario}`)
      else this.leidas.delete(`${id}:${idUsuario}`)
    }
  }

  async sincronizarAlertas(claves) {
    const actuales = new Set(claves)
    const nuevas = claves.filter((c) => !this.alertas.has(c))
    this.alertas = actuales
    return nuevas
  }

  async limpiar(antesDe) {
    const leidaPorAlguien = (id) => [...this.leidas].some((k) => k.startsWith(`${id}:`))
    this.datos = this.datos.filter((n) => !(n.fecha < iso(antesDe) && leidaPorAlguien(n.id)))
  }
}

const SELECT = `
  SELECT n.id_notificacion AS id, n.tipo, n.descripcion, n.fecha,
         n.id_venta AS "idVenta", n.id_insumo AS "idInsumo", n.id_producto AS "idProducto",
         n.id_orden AS "idOrden", n.id_compra AS "idCompra",
         EXISTS (SELECT 1 FROM tb_notificaciones_leidas l
                 WHERE l.id_notificacion = n.id_notificacion AND l.id_usuario = $1) AS leida
  FROM tb_notificaciones n`

export class NotificacionRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async crear({ tipo, descripcion, fecha, idVenta = null, idInsumo = null, idProducto = null, idOrden = null, idCompra = null }) {
    const { rows } = await this.db.consulta(
      `INSERT INTO tb_notificaciones (tipo, descripcion, fecha, id_venta, id_insumo, id_producto, id_orden, id_compra)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id_notificacion`,
      [tipo, descripcion, fecha, idVenta, idInsumo, idProducto, idOrden, idCompra]
    )
    return rows[0].id_notificacion
  }

  async listar({ idUsuario, limite = 300 }) {
    const { rows } = await this.db.consulta(`${SELECT} ORDER BY n.fecha DESC, n.id_notificacion DESC LIMIT $2`, [idUsuario, limite])
    return rows.map((n) => ({ ...n, fecha: iso(n.fecha) }))
  }

  async marcar(ids, idUsuario, leida) {
    if (ids.length === 0) return
    if (leida) {
      await this.db.consulta(
        `INSERT INTO tb_notificaciones_leidas (id_notificacion, id_usuario)
         SELECT unnest($1::int[]), $2 ON CONFLICT DO NOTHING`,
        [ids, idUsuario]
      )
    } else {
      await this.db.consulta('DELETE FROM tb_notificaciones_leidas WHERE id_notificacion = ANY($1::int[]) AND id_usuario = $2', [ids, idUsuario])
    }
  }

  // Deja vigentes solo estas claves y devuelve las que no estaban. Si dos servidores revisan a la vez,
  // solo uno "gana" cada clave nueva (ON CONFLICT), así el aviso no se duplica.
  async sincronizarAlertas(claves) {
    return this.db.conTransaccion(async (tx) => {
      await tx.query('DELETE FROM tb_alertas_vigentes WHERE NOT (clave = ANY($1::text[]))', [claves])
      const { rows } = await tx.query(
        'INSERT INTO tb_alertas_vigentes (clave) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING RETURNING clave',
        [claves]
      )
      return rows.map((r) => r.clave)
    })
  }

  async limpiar(antesDe) {
    await this.db.consulta(
      `DELETE FROM tb_notificaciones n WHERE n.fecha < $1
         AND EXISTS (SELECT 1 FROM tb_notificaciones_leidas l WHERE l.id_notificacion = n.id_notificacion)`,
      [antesDe]
    )
  }
}
