import { ConflictError } from '../../domain/shared/errors.js'
import { calcularFechaPrevista, repartirEnLotes, sumarNecesidades, validarDisponibilidad } from '../../domain/produccion/Orden.js'

// Órdenes de producción en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL
// (tb_ordenes_prod + tb_ordenes_detalle + tb_historial + tb_consumo_lote).
// Ambos devuelven { id, automatica, franja, fechaFranja, idEmpleado, idEncargado, empleado, encargado, idPedido, fechaSolicitud, fechaPrevista,
// fechaFabricacion, fechaEstado, historial: [{ estado, fecha }], items: [{ idProducto, nombre, unidad,
// cantidadSolicitada, cantidadProducida, estado, fechaEstado }] } con las fechas en ISO.
//
// Insumos: al crear (o editar) se revisa que alcancen para TODO y se descuentan de los lotes que
// vencen primero, guardando qué lote y cuánto gastó cada producto. Al cancelar, eliminar o editar
// se devuelve exactamente a esos lotes. Las cantidades se manejan en milésimas (ver Orden.js).
// Cada item de crear/actualizar trae `necesidades`: Map idInsumo → { milesimas, nombre, unidad }.
//
// Orden automática (crearAutomatica): una por franja y día. Cada producto se agrega solo si sus insumos
// alcanzan; los que no, se omiten. Si no queda ninguno, la orden no se crea.
//
// Orden de un pedido (crear con idPedido): queda ligada en tb_pedidos_ordenes. Un pedido tiene a lo sumo
// una orden activa (no cancelada); se revisa con el pedido bloqueado para que dos personas no la dupliquen.

const iso = (fecha) => (fecha ? new Date(fecha).toISOString() : null)
const aMilesimas = (cantidad) => Math.round(Number(cantidad) * 1000)
const YA_EXISTE = 'La franja ya tiene su orden automática.'
const SIN_INSUMOS = 'No alcanzan los insumos para ningún producto automático de la franja.'
const ultimoEstado = (orden) => orden.historial.at(-1)?.estado
const yaTieneOrden = (idPedido, idOrden) => new ConflictError(`El pedido ${idPedido} ya tiene la orden ${idOrden}.`)

export class OrdenRepositoryInMemory {
  // Los lotes viven en el repositorio de insumos y el stock en el de productos (como en Compras)
  constructor({ insumoRepository, productoRepository }) {
    this.insumos = insumoRepository
    this.productos = productoRepository
    this.ordenes = []
    this.siguienteId = 1
  }

  lote(idLote) {
    return this.insumos.datos.flatMap((i) => i.lotes).find((l) => l.id === idLote)
  }

  lotesDe(idInsumo) {
    const insumo = this.insumos.datos.find((i) => i.id === Number(idInsumo))
    return (insumo?.lotes ?? [])
      .filter((l) => !l.anulado && l.cantidadDisponible > 0)
      .map((l) => ({ idLote: l.id, milesimas: aMilesimas(l.cantidadDisponible), fechaVencimiento: l.fechaVencimiento }))
  }

  // Revisa todo antes de tocar un solo lote: si algo falta, no cambia nada
  consumir(orden, items) {
    const total = sumarNecesidades(items.map((i) => i.necesidades))
    const disponibles = new Map([...total.keys()].map((id) => [id, this.lotesDe(id).reduce((s, l) => s + l.milesimas, 0)]))
    validarDisponibilidad(total, disponibles)
    for (const item of items) {
      for (const [idInsumo, { milesimas }] of item.necesidades) {
        for (const uso of repartirEnLotes(this.lotesDe(idInsumo), milesimas)) {
          const lote = this.lote(uso.idLote)
          lote.cantidadDisponible = (aMilesimas(lote.cantidadDisponible) - uso.milesimas) / 1000
          orden.consumos.push({ idProducto: item.idProducto, idLote: uso.idLote, milesimas: uso.milesimas })
        }
      }
    }
  }

  // Devuelve lo que gastaron los productos indicados (todos si no se indican) y lo quita del registro
  devolver(orden, idProductos = null) {
    const aplica = (c) => !idProductos || idProductos.includes(c.idProducto)
    for (const c of orden.consumos.filter(aplica)) {
      const lote = this.lote(c.idLote)
      lote.cantidadDisponible = (aMilesimas(lote.cantidadDisponible) + c.milesimas) / 1000
    }
    const devueltos = orden.consumos.filter(aplica)
    orden.consumos = orden.consumos.filter((c) => !aplica(c))
    return devueltos
  }

  // Vuelve a descontar consumos ya calculados (deshace un devolver si algo falló después)
  reaplicar(orden, consumos) {
    for (const c of consumos) {
      const lote = this.lote(c.idLote)
      lote.cantidadDisponible = (aMilesimas(lote.cantidadDisponible) - c.milesimas) / 1000
      orden.consumos.push(c)
    }
  }

  aplicarEstado(orden, nuevoEstado, ahora) {
    if (!nuevoEstado) return
    orden.historial.push({ estado: nuevoEstado, fecha: iso(ahora) })
    orden.fechaEstado = iso(ahora)
    if (nuevoEstado === 'completado') orden.fechaFabricacion = iso(ahora)
  }

  async completar(orden) {
    if (!orden) return null
    const datos = structuredClone(orden)
    delete datos.consumos
    delete datos.idHorario
    const items = await Promise.all(datos.items.map(async (i) => {
      const p = await this.productos.buscarPorId(i.idProducto)
      return { ...i, nombre: p?.nombre ?? '' }
    }))
    return { ...datos, items: items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')) }
  }

  async listar() {
    return Promise.all([...this.ordenes].sort((a, b) => b.id - a.id).map((o) => this.completar(o)))
  }

  async buscarPorId(id) {
    return this.completar(this.ordenes.find((o) => o.id === Number(id)))
  }

  async nuevaOrden({ fechaSolicitud, fechaPrevista, items, automatica = false, idHorario = null, franja = null, fechaFranja = null }) {
    return {
      id: this.siguienteId, automatica, idHorario, franja, fechaFranja, idEmpleado: null, idEncargado: null, empleado: null, encargado: null,
      idPedido: null,
      fechaSolicitud: iso(fechaSolicitud), fechaPrevista: iso(fechaPrevista), fechaFabricacion: null,
      fechaEstado: iso(fechaSolicitud), historial: [{ estado: 'pendiente', fecha: iso(fechaSolicitud) }],
      items: await Promise.all(items.map(async (i) => ({
        idProducto: i.idProducto, unidad: (await this.productos.buscarPorId(i.idProducto)).unidadMedida,
        cantidadSolicitada: i.cantidad, cantidadProducida: null, estado: 'pendiente', fechaEstado: iso(fechaSolicitud),
      }))),
      consumos: [],
    }
  }

  async crear({ fechaSolicitud, fechaPrevista, items, idPedido = null, empleado = null, encargado = null }) {
    if (idPedido) {
      // Un pedido tiene a lo sumo una orden abierta; las terminadas (completadas o canceladas) no cuentan
      const activa = this.ordenes.find((o) => o.idPedido === idPedido && !['cancelado', 'completado'].includes(ultimoEstado(o)))
      if (activa) throw yaTieneOrden(idPedido, activa.id)
    }
    const orden = await this.nuevaOrden({ fechaSolicitud, fechaPrevista, items })
    Object.assign(orden, {
      idPedido, empleado, encargado, idEmpleado: empleado?.id ?? null, idEncargado: encargado?.id ?? null,
    })
    this.consumir(orden, items) // si no alcanza, lanza antes de guardar la orden
    this.siguienteId++
    this.ordenes.push(orden)
    return orden.id
  }

  async existeAutomatica(idHorario, fechaFranja) {
    return this.ordenes.some((o) => o.idHorario === idHorario && o.fechaFranja === fechaFranja)
  }

  async crearAutomatica({ idHorario, franja, fechaFranja, fechaSolicitud, items }) {
    if (await this.existeAutomatica(idHorario, fechaFranja)) {
      return { id: null, motivo: YA_EXISTE, omitidos: [] }
    }
    const orden = await this.nuevaOrden({ fechaSolicitud, fechaPrevista: fechaSolicitud, items: [], automatica: true, idHorario, franja, fechaFranja })
    const incluidos = []
    const omitidos = []
    for (const item of items) {
      try {
        this.consumir(orden, [item])
        incluidos.push(item)
      } catch (err) {
        if (!(err instanceof ConflictError)) throw err
        omitidos.push({ idProducto: item.idProducto, nombre: item.nombre, motivo: err.message })
      }
    }
    if (incluidos.length === 0) return { id: null, motivo: SIN_INSUMOS, omitidos }
    const conItems = await this.nuevaOrden({ fechaSolicitud, fechaPrevista: calcularFechaPrevista(fechaSolicitud, incluidos), items: incluidos })
    Object.assign(orden, { items: conItems.items, fechaPrevista: conItems.fechaPrevista })
    this.siguienteId++
    this.ordenes.push(orden)
    return { id: orden.id, omitidos }
  }

  async actualizar(id, { items, fechaPrevista, nuevoEstado, ahora }) {
    const orden = this.ordenes.find((o) => o.id === Number(id))
    const abiertos = orden.items.filter((i) => i.estado !== 'completado').map((i) => i.idProducto)
    const devueltos = this.devolver(orden, abiertos)
    try {
      this.consumir(orden, items)
    } catch (err) {
      this.reaplicar(orden, devueltos)
      throw err
    }
    const unidades = new Map(orden.items.map((i) => [i.idProducto, i.unidad]))
    orden.items = [
      ...orden.items.filter((i) => i.estado === 'completado'),
      ...await Promise.all(items.map(async (i) => ({
        idProducto: i.idProducto,
        unidad: unidades.get(i.idProducto) ?? (await this.productos.buscarPorId(i.idProducto)).unidadMedida,
        cantidadSolicitada: i.cantidad, cantidadProducida: null, estado: i.estado,
        fechaEstado: i.fechaEstado ?? iso(ahora),
      }))),
    ]
    orden.fechaPrevista = iso(fechaPrevista)
    this.aplicarEstado(orden, nuevoEstado, ahora)
  }

  async cambiarEstadoProducto(id, { idProducto, estado, cantidadProducida, nuevoEstado, ahora }) {
    const orden = this.ordenes.find((o) => o.id === Number(id))
    const item = orden.items.find((i) => i.idProducto === idProducto)
    Object.assign(item, { estado, cantidadProducida, fechaEstado: iso(ahora) })
    if (estado === 'completado') {
      this.productos.productos.find((p) => p.id === idProducto).stock += cantidadProducida
    }
    this.aplicarEstado(orden, nuevoEstado, ahora)
  }

  async cancelar(id, { ahora }) {
    const orden = this.ordenes.find((o) => o.id === Number(id))
    this.devolver(orden, orden.items.filter((i) => i.estado !== 'completado').map((i) => i.idProducto))
    this.aplicarEstado(orden, 'cancelado', ahora)
  }

  // encargado: { id, nombre } | null
  async asignarEncargado(id, encargado) {
    Object.assign(this.ordenes.find((o) => o.id === Number(id)), { encargado, idEncargado: encargado?.id ?? null })
  }

  async eliminar(id) {
    const orden = this.ordenes.find((o) => o.id === Number(id))
    this.devolver(orden)
    this.ordenes = this.ordenes.filter((o) => o !== orden)
  }
}

// ---------------------------------------------------------------------------------------------

const SELECT_ORDEN = `
  SELECT o.id_orden AS id, o.automatica,
         (SELECT h.descripcion FROM tb_horario h WHERE h.id_horario = o.id_horario) AS franja,
         to_char(o.fecha_franja, 'YYYY-MM-DD') AS "fechaFranja", o.id_empleado AS "idEmpleado", o.id_empleado_encargado AS "idEncargado",
         (SELECT json_build_object('id', e.id_empleado, 'nombre', e.nombre, 'documento', e.numero_documento)
          FROM tb_empleados e WHERE e.id_empleado = o.id_empleado) AS empleado,
         (SELECT json_build_object('id', e.id_empleado, 'nombre', e.nombre) FROM tb_empleados e WHERE e.id_empleado = o.id_empleado_encargado) AS encargado,
         (SELECT po.id_venta FROM tb_pedidos_ordenes po WHERE po.id_orden = o.id_orden) AS "idPedido",
         o.fecha_solicitud AS "fechaSolicitud", o.fecha_prevista AS "fechaPrevista",
         o.fecha_fabricacion AS "fechaFabricacion", o.fecha_estado AS "fechaEstado",
         COALESCE((
           SELECT json_agg(json_build_object('estado', h.estado, 'fecha', h.fecha_estado)
                           ORDER BY h.fecha_estado, h.id_historial)
           FROM tb_historial h WHERE h.id_orden = o.id_orden
         ), '[]'::json) AS historial,
         COALESCE((
           SELECT json_agg(json_build_object(
                    'idProducto', d.id_producto, 'nombre', p.nombre, 'unidad', u.abreviatura,
                    'cantidadSolicitada', d.cantidad_solicitada, 'cantidadProducida', d.cantidad_producida,
                    'estado', d.estado_actual, 'fechaEstado', d.fecha_estado
                  ) ORDER BY p.nombre)
           FROM tb_ordenes_detalle d
           JOIN tb_producto p      ON p.id_producto      = d.id_producto
           JOIN tb_unidad_medida u ON u.id_unidad_medida = d.id_unidad_medida
           WHERE d.id_orden = o.id_orden
         ), '[]'::json) AS items
  FROM tb_ordenes_prod o`

// Fechas en ISO (las de json_agg llegan como texto con zona horaria)
const desdeFila = (fila) => ({
  ...fila,
  fechaSolicitud: iso(fila.fechaSolicitud),
  fechaPrevista: iso(fila.fechaPrevista),
  fechaFabricacion: iso(fila.fechaFabricacion),
  fechaEstado: iso(fila.fechaEstado),
  historial: fila.historial.map((h) => ({ ...h, fecha: iso(h.fecha) })),
  items: fila.items.map((i) => ({ ...i, fechaEstado: iso(i.fechaEstado) })),
})

export class OrdenRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_ORDEN} ORDER BY o.id_orden DESC`)
    return rows.map(desdeFila)
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_ORDEN} WHERE o.id_orden = $1`, [id])
    return rows[0] ? desdeFila(rows[0]) : null
  }

  async crear({ fechaSolicitud, fechaPrevista, items, idPedido = null, empleado = null, encargado = null }) {
    return this.db.conTransaccion(async (tx) => {
      if (idPedido) {
        await tx.query('SELECT 1 FROM tb_ventas WHERE id_venta = $1 FOR UPDATE', [idPedido])
        const { rows: activas } = await tx.query(
          `SELECT po.id_orden FROM tb_pedidos_ordenes po
           WHERE po.id_venta = $1 AND (SELECT h.estado FROM tb_historial h WHERE h.id_orden = po.id_orden
                                       ORDER BY h.fecha_estado DESC, h.id_historial DESC LIMIT 1) NOT IN ('cancelado', 'completado')`,
          [idPedido]
        )
        if (activas.length > 0) throw yaTieneOrden(idPedido, activas[0].id_orden)
      }
      const { rows } = await tx.query(
        `INSERT INTO tb_ordenes_prod (automatica, fecha_solicitud, fecha_prevista, fecha_estado, id_empleado, id_empleado_encargado)
         VALUES (false, $1, $2, $1, $3, $4) RETURNING id_orden`,
        [fechaSolicitud, fechaPrevista, empleado?.id ?? null, encargado?.id ?? null]
      )
      const id = rows[0].id_orden
      await tx.query(`INSERT INTO tb_historial (id_orden, estado, fecha_estado) VALUES ($1, 'pendiente', $2)`, [id, fechaSolicitud])
      await insertarItems(tx, id, items.map((i) => ({ ...i, estado: 'pendiente', fechaEstado: fechaSolicitud })))
      await consumir(tx, id, items)
      if (idPedido) await tx.query('INSERT INTO tb_pedidos_ordenes (id_venta, id_orden) VALUES ($1, $2)', [idPedido, id])
      return id
    })
  }

  async existeAutomatica(idHorario, fechaFranja) {
    const { rows } = await this.db.consulta(
      'SELECT 1 FROM tb_ordenes_prod WHERE id_horario = $1 AND fecha_franja = $2', [idHorario, fechaFranja]
    )
    return rows.length > 0
  }

  // El índice único (id_horario, fecha_franja) evita duplicados aunque dos procesos la generen a la vez
  async crearAutomatica({ idHorario, fechaFranja, fechaSolicitud, items }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query(
          `INSERT INTO tb_ordenes_prod (automatica, id_horario, fecha_franja, fecha_solicitud, fecha_prevista, fecha_estado)
           VALUES (true, $1, $2, $3, $3, $3)
           ON CONFLICT (id_horario, fecha_franja) WHERE id_horario IS NOT NULL DO NOTHING
           RETURNING id_orden`,
          [idHorario, fechaFranja, fechaSolicitud]
        )
        if (rows.length === 0) return { id: null, motivo: YA_EXISTE, omitidos: [] }
        const id = rows[0].id_orden

        const incluidos = []
        const omitidos = []
        for (const item of items) {
          await insertarItems(tx, id, [{ ...item, estado: 'pendiente', fechaEstado: fechaSolicitud }])
          try {
            await consumir(tx, id, [item]) // revisa antes de descontar: si no alcanza, no toca ningún lote
            incluidos.push(item)
          } catch (err) {
            if (!(err instanceof ConflictError)) throw err
            await tx.query('DELETE FROM tb_ordenes_detalle WHERE id_orden = $1 AND id_producto = $2', [id, item.idProducto])
            omitidos.push({ idProducto: item.idProducto, nombre: item.nombre, motivo: err.message })
          }
        }
        if (incluidos.length === 0) throw new SinProductos(omitidos) // deshace la orden vacía

        await tx.query(`INSERT INTO tb_historial (id_orden, estado, fecha_estado) VALUES ($1, 'pendiente', $2)`, [id, fechaSolicitud])
        await tx.query('UPDATE tb_ordenes_prod SET fecha_prevista = $2 WHERE id_orden = $1', [id, calcularFechaPrevista(fechaSolicitud, incluidos)])
        return { id, omitidos }
      })
    } catch (err) {
      if (err instanceof SinProductos) return { id: null, motivo: SIN_INSUMOS, omitidos: err.omitidos }
      throw err
    }
  }

  async actualizar(id, { items, fechaPrevista, nuevoEstado, ahora }) {
    await this.db.conTransaccion(async (tx) => {
      await tx.query('SELECT 1 FROM tb_ordenes_prod WHERE id_orden = $1 FOR UPDATE', [id])
      const { rows } = await tx.query(
        `SELECT id_producto FROM tb_ordenes_detalle WHERE id_orden = $1 AND estado_actual <> 'completado'`, [id]
      )
      await devolver(tx, id, rows.map((r) => r.id_producto))
      await tx.query(`DELETE FROM tb_ordenes_detalle WHERE id_orden = $1 AND estado_actual <> 'completado'`, [id])
      await insertarItems(tx, id, items.map((i) => ({ ...i, fechaEstado: i.fechaEstado ?? ahora })))
      await consumir(tx, id, items)
      await tx.query('UPDATE tb_ordenes_prod SET fecha_prevista = $2 WHERE id_orden = $1', [id, fechaPrevista])
      await aplicarEstado(tx, id, nuevoEstado, ahora)
    })
  }

  async cambiarEstadoProducto(id, { idProducto, estado, cantidadProducida, nuevoEstado, ahora }) {
    await this.db.conTransaccion(async (tx) => {
      await tx.query(
        `UPDATE tb_ordenes_detalle SET estado_actual = $3, cantidad_producida = $4, fecha_estado = $5
         WHERE id_orden = $1 AND id_producto = $2`,
        [id, idProducto, estado, cantidadProducida, ahora]
      )
      if (estado === 'completado') {
        await tx.query('UPDATE tb_producto SET stock_actual = stock_actual + $2 WHERE id_producto = $1', [idProducto, cantidadProducida])
      }
      await aplicarEstado(tx, id, nuevoEstado, ahora)
    })
  }

  async cancelar(id, { ahora }) {
    await this.db.conTransaccion((tx) => cancelarOrdenEnTx(tx, id, ahora))
  }

  async asignarEncargado(id, encargado) {
    await this.db.consulta('UPDATE tb_ordenes_prod SET id_empleado_encargado = $2 WHERE id_orden = $1', [id, encargado?.id ?? null])
  }

  async eliminar(id) {
    await this.db.conTransaccion(async (tx) => {
      await devolver(tx, id, null)
      await tx.query('DELETE FROM tb_ordenes_prod WHERE id_orden = $1', [id])
    })
  }
}

class SinProductos extends Error {
  constructor(omitidos) {
    super(SIN_INSUMOS)
    this.omitidos = omitidos
  }
}

async function insertarItems(tx, idOrden, items) {
  for (const i of items) {
    await tx.query(
      `INSERT INTO tb_ordenes_detalle (id_orden, id_producto, cantidad_solicitada, estado_actual, fecha_estado, id_unidad_medida)
       SELECT $1, id_producto, $3, $4, $5, id_unidad_medida FROM tb_producto WHERE id_producto = $2`,
      [idOrden, i.idProducto, i.cantidad, i.estado, i.fechaEstado]
    )
  }
}

// Bloquea los lotes de los insumos necesarios (nadie más los gasta mientras tanto), revisa que
// alcancen para todo y descuenta de los que vencen primero
async function consumir(tx, idOrden, items) {
  const total = sumarNecesidades(items.map((i) => i.necesidades))
  if (total.size === 0) return
  const { rows } = await tx.query(
    `SELECT l.id_lote, d.id_insumo, l.cantidad_disponible, to_char(l.fecha_vencimiento, 'YYYY-MM-DD') AS vence
     FROM tb_lote l
     JOIN tb_detalle_compra d ON d.id_detalle_compra = l.id_detalle_compra
     JOIN tb_compras c        ON c.id_compra         = d.id_compra
     WHERE d.id_insumo = ANY($1::int[]) AND c.estado <> 'anulada' AND l.cantidad_disponible > 0
     ORDER BY l.id_lote
     FOR UPDATE OF l`,
    [[...total.keys()]]
  )
  const lotes = new Map()
  for (const r of rows) {
    const lista = lotes.get(r.id_insumo) ?? []
    lista.push({ idLote: r.id_lote, milesimas: aMilesimas(r.cantidad_disponible), fechaVencimiento: r.vence })
    lotes.set(r.id_insumo, lista)
  }
  const disponibles = new Map([...lotes].map(([id, l]) => [id, l.reduce((s, x) => s + x.milesimas, 0)]))
  validarDisponibilidad(total, disponibles)

  for (const item of items) {
    for (const [idInsumo, { milesimas }] of item.necesidades) {
      const delInsumo = lotes.get(idInsumo)
      for (const uso of repartirEnLotes(delInsumo, milesimas)) {
        delInsumo.find((l) => l.idLote === uso.idLote).milesimas -= uso.milesimas
        await tx.query('UPDATE tb_lote SET cantidad_disponible = cantidad_disponible - $2 WHERE id_lote = $1', [uso.idLote, uso.milesimas / 1000])
        await tx.query(
          'INSERT INTO tb_consumo_lote (id_orden, id_producto, id_lote, cantidad) VALUES ($1, $2, $3, $4)',
          [idOrden, item.idProducto, uso.idLote, uso.milesimas / 1000]
        )
      }
    }
  }
}

// Devuelve a sus lotes lo que gastaron los productos indicados (null = todos) y borra el registro
async function devolver(tx, idOrden, idProductos) {
  if (idProductos && idProductos.length === 0) return
  await tx.query(
    `UPDATE tb_lote l SET cantidad_disponible = l.cantidad_disponible + c.total
     FROM (SELECT id_lote, sum(cantidad) AS total FROM tb_consumo_lote
           WHERE id_orden = $1 AND ($2::int[] IS NULL OR id_producto = ANY($2::int[]))
           GROUP BY id_lote) c
     WHERE l.id_lote = c.id_lote`,
    [idOrden, idProductos]
  )
  await tx.query(
    'DELETE FROM tb_consumo_lote WHERE id_orden = $1 AND ($2::int[] IS NULL OR id_producto = ANY($2::int[]))',
    [idOrden, idProductos]
  )
}

// Cancela dentro de una transacción ajena (al anular un pedido): devuelve los insumos de lo no completado
export async function cancelarOrdenEnTx(tx, idOrden, ahora) {
  const { rows } = await tx.query(
    `SELECT id_producto FROM tb_ordenes_detalle WHERE id_orden = $1 AND estado_actual <> 'completado'`, [idOrden]
  )
  await devolver(tx, idOrden, rows.map((r) => r.id_producto))
  await aplicarEstado(tx, idOrden, 'cancelado', ahora)
}

async function aplicarEstado(tx, idOrden, nuevoEstado, ahora) {
  if (!nuevoEstado) return
  await tx.query('INSERT INTO tb_historial (id_orden, estado, fecha_estado) VALUES ($1, $2, $3)', [idOrden, nuevoEstado, ahora])
  await tx.query(
    `UPDATE tb_ordenes_prod SET fecha_estado = $2,
            fecha_fabricacion = CASE WHEN $3 = 'completado' THEN $2 ELSE fecha_fabricacion END
     WHERE id_orden = $1`,
    [idOrden, ahora, nuevoEstado]
  )
}
