import { ConflictError } from '../../domain/shared/errors.js'
import { validarStock } from '../../domain/ventas/Venta.js'
import { cancelarOrdenEnTx } from '../produccion/OrdenRepositories.js'

// Ventas en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL
// (tb_ventas + tb_ventas_detalle + tb_historial_venta). Ambos devuelven { id, fecha, canal, estado, metodo,
// pagoUnico, fechaEntrega, cliente: { id, nombre, tipoDocumento, numeroDocumento, generico },
// empleado: { id, nombre } | null (quien la registró; null en las de la página y en las antiguas),
// items: [{ idProducto, nombre, cantidad, precioUnitario }], comprobantes: [{ slot, fecha, ruta }],
// historial: [{ estado, fecha, motivo }] } con las fechas en ISO.
// Stock: crear(descontarStock) y cambiarEstado(stock: 'descontar' | 'devolver') revisan que alcance para
// toda la venta antes de tocar nada. cambiarEstado exige que la venta siga en estadoActual (si otra persona
// la cambió mientras tanto → 409) y puede cancelar órdenes de producción en la misma transacción.

const iso = (fecha) => (fecha ? new Date(fecha).toISOString() : null)
const CAMBIADA = 'El registro cambió de estado mientras tanto. Recarga e intenta de nuevo.'

export class VentaRepositoryInMemory {
  // El stock vive en el repositorio de productos y los clientes en el suyo
  constructor({ productoRepository, clienteRepository, ordenRepository = null }) {
    this.productos = productoRepository
    this.clientes = clienteRepository
    this.ordenes = ordenRepository
    this.datos = []
    this.siguienteId = 1
  }

  producto(id) {
    return this.productos.productos.find((p) => p.id === id)
  }

  async completar(venta) {
    if (!venta) return null
    const datos = structuredClone(venta)
    const items = datos.lineas.map((l) => ({ ...l, nombre: this.producto(l.idProducto)?.nombre ?? '' }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    delete datos.lineas
    delete datos.idCliente
    return { ...datos, cliente: await this.clientes.buscarPorId(venta.idCliente), items }
  }

  async listar({ canales }) {
    const lista = this.datos.filter((v) => canales.includes(v.canal)).sort((a, b) => b.id - a.id)
    return Promise.all(lista.map((v) => this.completar(v)))
  }

  async buscarPorId(id) {
    return this.completar(this.datos.find((v) => v.id === Number(id)))
  }

  stockDe(lineas) {
    return new Map(lineas.map((l) => {
      const p = this.producto(l.idProducto)
      return [l.idProducto, { nombre: p?.nombre, stock: p?.stock ?? 0 }]
    }))
  }

  async crear({ fecha, canal, metodo, pagoUnico, fechaEntrega = null, idCliente, empleado = null, lineas, descontarStock = true }) {
    if (descontarStock) {
      validarStock(lineas, this.stockDe(lineas))
      for (const l of lineas) this.producto(l.idProducto).stock -= l.cantidad
    }
    const id = this.siguienteId++
    this.datos.push({
      id, fecha: iso(fecha), canal, estado: 'pendiente', metodo, pagoUnico, fechaEntrega: iso(fechaEntrega), idCliente,
      empleado: empleado ? { id: empleado.id, nombre: empleado.nombre } : null,
      lineas: lineas.map(({ idProducto, cantidad, precioUnitario }) => ({ idProducto, cantidad, precioUnitario })),
      comprobantes: [], historial: [{ estado: 'pendiente', fecha: iso(fecha), motivo: null }],
    })
    return id
  }

  async cambiarEstado(id, { estadoActual, estado, motivo, ahora, stock = null, cancelarOrdenes = [] }) {
    const venta = this.datos.find((v) => v.id === Number(id))
    if (venta.estado !== estadoActual) throw new ConflictError(CAMBIADA)
    if (stock === 'descontar') {
      validarStock(venta.lineas, this.stockDe(venta.lineas))
      for (const l of venta.lineas) this.producto(l.idProducto).stock -= l.cantidad
    }
    if (stock === 'devolver') for (const l of venta.lineas) this.producto(l.idProducto).stock += l.cantidad
    for (const idOrden of cancelarOrdenes) await this.ordenes.cancelar(idOrden, { ahora })
    venta.estado = estado
    venta.historial.push({ estado, fecha: iso(ahora), motivo })
  }

  async guardarComprobante(id, { slot, ruta, fecha, nuevoEstado, ahora }) {
    const venta = this.datos.find((v) => v.id === Number(id))
    const anterior = venta.comprobantes.find((c) => c.slot === slot)?.ruta ?? null
    venta.comprobantes = [...venta.comprobantes.filter((c) => c.slot !== slot), { slot, fecha: iso(fecha), ruta }]
      .sort((a, b) => a.slot - b.slot)
    if (nuevoEstado) {
      venta.estado = nuevoEstado
      venta.historial.push({ estado: nuevoEstado, fecha: iso(ahora), motivo: null })
    }
    return anterior
  }
}

// ---------------------------------------------------------------------------------------------

const SELECT_VENTA = `
  SELECT v.id_venta AS id, v.fecha, v.canal, v.estado, v.metodo_pago AS metodo, v.pago_unico AS "pagoUnico",
         v.fecha_entrega AS "fechaEntrega",
         json_build_object('id', c.id_cliente, 'nombre', c.nombre, 'tipoDocumento', c.tipo_documento,
                           'numeroDocumento', c.numero_documento, 'generico', c.tipo_documento = 'NN') AS cliente,
         CASE WHEN e.id_empleado IS NULL THEN NULL ELSE json_build_object('id', e.id_empleado, 'nombre', e.nombre) END AS empleado,
         COALESCE((
           SELECT json_agg(json_build_object('idProducto', d.id_producto, 'nombre', p.nombre, 'cantidad', d.cantidad,
                                             'precioUnitario', d.precio_unitario) ORDER BY p.nombre)
           FROM tb_ventas_detalle d JOIN tb_producto p ON p.id_producto = d.id_producto
           WHERE d.id_venta = v.id_venta
         ), '[]'::json) AS items,
         COALESCE((
           SELECT json_agg(json_build_object('estado', h.estado, 'fecha', h.fecha_estado, 'motivo', h.motivo)
                           ORDER BY h.fecha_estado, h.id_historial)
           FROM tb_historial_venta h WHERE h.id_venta = v.id_venta
         ), '[]'::json) AS historial,
         v.url_comprobante_1, v.fecha_comprobante_1, v.url_comprobante_2, v.fecha_comprobante_2
  FROM tb_ventas v
  JOIN tb_clientes c ON c.id_cliente = v.id_cliente
  LEFT JOIN tb_empleados e ON e.id_empleado = v.id_empleado`

const desdeFila = ({ url_comprobante_1: r1, fecha_comprobante_1: f1, url_comprobante_2: r2, fecha_comprobante_2: f2, ...fila }) => ({
  ...fila,
  fecha: iso(fila.fecha),
  fechaEntrega: iso(fila.fechaEntrega),
  items: fila.items.map((i) => ({ ...i, precioUnitario: Number(i.precioUnitario) })),
  historial: fila.historial.map((h) => ({ ...h, fecha: iso(h.fecha) })),
  comprobantes: [r1 && { slot: 1, fecha: iso(f1), ruta: r1 }, r2 && { slot: 2, fecha: iso(f2), ruta: r2 }].filter(Boolean),
})

// Columnas del comprobante según el pago (solo 1 o 2: nunca texto del usuario dentro del SQL)
const COLUMNAS_PAGO = {
  1: { url: 'url_comprobante_1', fecha: 'fecha_comprobante_1' },
  2: { url: 'url_comprobante_2', fecha: 'fecha_comprobante_2' },
}

// Hasta el login real (4.9) el usuario del token puede no existir en tb_usuarios: entonces queda NULL
const registrarEstado = (tx, idVenta, estado, fecha, motivo, idUsuario) =>
  tx.query(
    `INSERT INTO tb_historial_venta (id_venta, estado, fecha_estado, motivo, id_usuario)
     VALUES ($1, $2, $3, $4, (SELECT id_usuario FROM tb_usuarios WHERE id_usuario = $5::int))`,
    [idVenta, estado, fecha, motivo, idUsuario]
  )

// Bloquea los productos (nadie más vende ese stock mientras tanto), revisa que alcance y lo descuenta
async function descontar(tx, lineas) {
  const { rows: productos } = await tx.query(
    `SELECT id_producto, nombre, stock_actual FROM tb_producto WHERE id_producto = ANY($1::int[])
     ORDER BY id_producto FOR UPDATE`,
    [lineas.map((l) => l.idProducto)]
  )
  validarStock(lineas, new Map(productos.map((p) => [p.id_producto, { nombre: p.nombre, stock: Number(p.stock_actual) }])))
  for (const l of lineas) {
    await tx.query('UPDATE tb_producto SET stock_actual = stock_actual - $2 WHERE id_producto = $1', [l.idProducto, l.cantidad])
  }
}

export class VentaRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar({ canales }) {
    const { rows } = await this.db.consulta(`${SELECT_VENTA} WHERE v.canal = ANY($1::text[]) ORDER BY v.id_venta DESC`, [canales])
    return rows.map(desdeFila)
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_VENTA} WHERE v.id_venta = $1`, [id])
    return rows[0] ? desdeFila(rows[0]) : null
  }

  async crear({ fecha, canal, metodo, pagoUnico, fechaEntrega = null, idCliente, empleado = null, idUsuario, lineas, descontarStock = true }) {
    return this.db.conTransaccion(async (tx) => {
      if (descontarStock) await descontar(tx, lineas)
      const { rows } = await tx.query(
        `INSERT INTO tb_ventas (fecha, fecha_entrega, estado, id_cliente, metodo_pago, canal, pago_unico, id_empleado)
         VALUES ($1, $2, 'pendiente', $3, $4, $5, $6, $7) RETURNING id_venta`,
        [fecha, fechaEntrega, idCliente, metodo, canal, pagoUnico, empleado?.id ?? null]
      )
      const id = rows[0].id_venta
      for (const l of lineas) {
        await tx.query(
          'INSERT INTO tb_ventas_detalle (id_venta, id_producto, precio_unitario, cantidad) VALUES ($1, $2, $3, $4)',
          [id, l.idProducto, l.precioUnitario, l.cantidad]
        )
      }
      await registrarEstado(tx, id, 'pendiente', fecha, null, idUsuario)
      return id
    })
  }

  // La condición "sigue en estadoActual" evita mover el stock dos veces si dos personas cambian el estado a la vez
  async cambiarEstado(id, { estadoActual, estado, motivo, idUsuario, ahora, stock = null, cancelarOrdenes = [] }) {
    await this.db.conTransaccion(async (tx) => {
      const { rowCount } = await tx.query(
        'UPDATE tb_ventas SET estado = $2 WHERE id_venta = $1 AND estado = $3', [id, estado, estadoActual]
      )
      if (rowCount === 0) throw new ConflictError(CAMBIADA)
      if (stock === 'descontar') {
        const { rows } = await tx.query('SELECT id_producto AS "idProducto", cantidad FROM tb_ventas_detalle WHERE id_venta = $1', [id])
        await descontar(tx, rows)
      }
      for (const idOrden of cancelarOrdenes) await cancelarOrdenEnTx(tx, idOrden, ahora)
      if (stock === 'devolver') {
        await tx.query(
          `UPDATE tb_producto p SET stock_actual = p.stock_actual + d.cantidad
           FROM tb_ventas_detalle d WHERE d.id_venta = $1 AND d.id_producto = p.id_producto`,
          [id]
        )
      }
      await registrarEstado(tx, id, estado, ahora, motivo, idUsuario)
    })
  }

  async guardarComprobante(id, { slot, ruta, fecha, nuevoEstado, idUsuario, ahora }) {
    const col = COLUMNAS_PAGO[slot]
    return this.db.conTransaccion(async (tx) => {
      const { rows } = await tx.query(`SELECT ${col.url} AS anterior FROM tb_ventas WHERE id_venta = $1 FOR UPDATE`, [id])
      await tx.query(`UPDATE tb_ventas SET ${col.url} = $2, ${col.fecha} = $3 WHERE id_venta = $1`, [id, ruta, fecha])
      if (nuevoEstado) {
        await tx.query('UPDATE tb_ventas SET estado = $2 WHERE id_venta = $1', [id, nuevoEstado])
        await registrarEstado(tx, id, nuevoEstado, ahora, null, idUsuario)
      }
      return rows[0]?.anterior ?? null
    })
  }
}
