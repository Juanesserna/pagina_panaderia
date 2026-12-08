import { ConflictError } from '../../domain/shared/errors.js'
import { ESTADOS_COMPRA, claveFactura } from '../../domain/compras/Compra.js'

// Compras en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL.
// Ambos devuelven { id, fechaRegistro, idProveedor, proveedor, numeroFactura, fechaFactura, horaFactura,
// descuento, ivaTotal, estado, notas, detalle: [{ id, idInsumo, insumo, categoria, unidad, cantidad, valorUnitario,
// descuento, idLote, codigoLote, cantidadDisponible, fechaVencimiento }] }.

// En memoria los lotes viven en InsumoRepositoryInMemory y el conteo de compras en ProveedorRepositoryInMemory.
export class CompraRepositoryInMemory {
  constructor({ insumoRepository, proveedorRepository }) {
    this.insumos = insumoRepository
    this.proveedores = proveedorRepository
    this.datos = []
    // La semilla de Insumos ya trae un lote de la compra 1: las de memoria arrancan después
    this.siguienteId = 101
    this.siguienteLinea = 1
  }

  async completar(compra) {
    if (!compra) return null
    const proveedor = await this.proveedores.buscarPorId(compra.idProveedor)
    const detalle = await Promise.all(compra.lineas.map(async (l) => {
      const insumo = await this.insumos.buscarPorId(l.idInsumo)
      const lote = insumo?.lotes.find((x) => x.id === l.idLote)
      return {
        id: l.id, idInsumo: l.idInsumo, insumo: insumo?.nombre ?? null, categoria: insumo?.categoria ?? null,
        unidad: insumo?.unidad ?? null,
        cantidad: l.cantidad, valorUnitario: l.valorUnitario, descuento: l.descuento,
        idLote: l.idLote, codigoLote: lote?.codigoLote ?? null, cantidadDisponible: lote?.cantidadDisponible ?? 0,
        fechaVencimiento: l.fechaVencimiento,
      }
    }))
    const resto = { ...compra }
    delete resto.lineas
    return { ...resto, proveedor: proveedor?.nombre ?? null, detalle }
  }

  async listar() {
    return Promise.all([...this.datos].sort((a, b) => b.id - a.id).map((c) => this.completar(c)))
  }

  async buscarPorId(id) {
    return this.completar(this.datos.find((c) => c.id === Number(id)))
  }

  async existeFactura(idProveedor, clave) {
    return this.datos.some((c) => c.idProveedor === idProveedor && claveFactura(c.numeroFactura) === clave)
  }

  async registrar({ detalle, ...compra }) {
    const id = this.siguienteId++
    const lineas = detalle.map((l) => {
      const lote = this.insumos.agregarLote(l.idInsumo, {
        idCompra: id, cantidad: l.cantidad, fechaFactura: compra.fechaFactura,
        fechaVencimiento: l.fechaVencimiento, costoNeto: l.costoNeto,
      })
      return {
        id: this.siguienteLinea++, idInsumo: l.idInsumo, cantidad: l.cantidad, valorUnitario: l.valorUnitario,
        descuento: l.descuento, idLote: lote.id, fechaVencimiento: l.fechaVencimiento,
      }
    })
    this.proveedores.sumarCompra(compra.idProveedor)
    this.datos.push({ id, fechaRegistro: new Date().toISOString(), ...compra, estado: ESTADOS_COMPRA.REGISTRADA, lineas })
    return id
  }

  async anular(id) {
    this.datos.find((c) => c.id === Number(id)).estado = ESTADOS_COMPRA.ANULADA
    this.insumos.anularLotes(Number(id))
  }
}

// El código del lote se arma igual que en InsumoRepositoryPostgres: LT-<fecha factura>-<id lote>
const SELECT_COMPRA = `
  SELECT co.id_compra AS id, co.fecha_solicitud AS "fechaRegistro", co.id_proveedor AS "idProveedor",
         p.nombre_empresa AS proveedor, co.numero_factura AS "numeroFactura",
         to_char(co.fecha_factura, 'YYYY-MM-DD') AS "fechaFactura", to_char(co.hora_factura, 'HH24:MI') AS "horaFactura",
         co.descuento_general AS descuento, co.iva_total AS "ivaTotal", co.estado, co.notas,
         COALESCE((
           SELECT json_agg(json_build_object(
                    'id', d.id_detalle_compra,
                    'idInsumo', d.id_insumo,
                    'insumo', i.nombre,
                    'categoria', cat.nombre,
                    'unidad', u.abreviatura,
                    'cantidad', d.cantidad_comprada,
                    'valorUnitario', d.valor_unitario,
                    'descuento', d.descuento_insumo,
                    'idLote', l.id_lote,
                    'codigoLote', 'LT-' || to_char(co.fecha_factura, 'YYYYMMDD') || '-' || lpad(l.id_lote::text, 5, '0'),
                    'cantidadDisponible', l.cantidad_disponible,
                    'fechaVencimiento', to_char(l.fecha_vencimiento, 'YYYY-MM-DD')
                  ) ORDER BY d.id_detalle_compra)
           FROM tb_detalle_compra d
           JOIN tb_insumo i ON i.id_insumo = d.id_insumo
           JOIN tb_categorias cat ON cat.id_categoria = i.id_categoria
           JOIN tb_unidad_medida u ON u.id_unidad_medida = d.id_unidad_medida
           LEFT JOIN tb_lote l ON l.id_detalle_compra = d.id_detalle_compra
           WHERE d.id_compra = co.id_compra
         ), '[]'::json) AS detalle
  FROM tb_compras co
  JOIN tb_proveedor p ON p.id_proveedor = co.id_proveedor`

const FACTURA_REPETIDA = '23505'

export class CompraRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_COMPRA} ORDER BY co.id_compra DESC`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_COMPRA} WHERE co.id_compra = $1`, [id])
    return rows[0] ?? null
  }

  async existeFactura(idProveedor, clave) {
    const { rows } = await this.db.consulta(
      `SELECT 1 FROM tb_compras
       WHERE id_proveedor = $1 AND lower(regexp_replace(trim(numero_factura), '\\s+', ' ', 'g')) = $2 LIMIT 1`,
      [idProveedor, clave]
    )
    return rows.length > 0
  }

  // Compra, líneas, lotes y costo máximo en una sola transacción: se guarda todo o nada
  async registrar({ detalle, ...c }) {
    try {
      return await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query(
          `INSERT INTO tb_compras (numero_factura, fecha_factura, hora_factura, iva_total, descuento_general, notas, id_proveedor)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id_compra`,
          [c.numeroFactura, c.fechaFactura, c.horaFactura, c.ivaTotal, c.descuento, c.notas, c.idProveedor]
        )
        const idCompra = rows[0].id_compra
        for (const l of detalle) {
          const linea = await tx.query(
            `INSERT INTO tb_detalle_compra (id_compra, id_insumo, id_unidad_medida, cantidad_comprada, valor_unitario, descuento_insumo)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_detalle_compra`,
            [idCompra, l.idInsumo, l.idUnidadMedida, l.cantidad, l.valorUnitario, l.descuento]
          )
          await tx.query(
            `INSERT INTO tb_lote (id_detalle_compra, cantidad_disponible, fecha_vencimiento) VALUES ($1, $2, $3)`,
            [linea.rows[0].id_detalle_compra, l.cantidad, l.fechaVencimiento]
          )
          await tx.query(
            `UPDATE tb_insumo SET costo_maximo = GREATEST(COALESCE(costo_maximo, 0), $2) WHERE id_insumo = $1`,
            [l.idInsumo, l.costoNeto]
          )
        }
        return idCompra
      })
    } catch (err) {
      // Dos personas registrando la misma factura a la vez: lo frena el UNIQUE de la tabla
      if (err.code === FACTURA_REPETIDA) throw new ConflictError(`La factura ${c.numeroFactura} ya está registrada para este proveedor`)
      throw err
    }
  }

  async anular(id) {
    await this.db.consulta(`UPDATE tb_compras SET estado = $2 WHERE id_compra = $1`, [id, ESTADOS_COMPRA.ANULADA])
  }
}
