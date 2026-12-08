import { ConflictError } from '../../domain/shared/errors.js'
import { claveNombreInsumo } from '../../domain/insumos/Insumo.js'

// Insumos en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL (tb_insumo).
// Ambos devuelven { id, nombre, idCategoria, categoria, idUnidadMedida, unidad, stockMinimo, costoMaximo,
// activo, compras, recetas, lotes }.
// Lote: { id, idCompra, codigoLote, cantidadRecibida, cantidadDisponible, fechaRecepcion, fechaVencimiento, anulado }.
// Los lotes nacen de las compras (tb_detalle_compra → tb_lote); aquí solo se leen.

// Ids de categoría y unidad = los de CategoriaRepositoryInMemory y CatalogoRepositoryInMemory
const SEMILLA = [
  {
    nombre: 'Harina de trigo (común y para pastelería)', idCategoria: 1, idUnidadMedida: 1, stockMinimo: 50,
    costoMaximo: 2350, compras: 1, recetas: 2,
    lotes: [{
      id: 1, idCompra: 1, codigoLote: 'LT-20261130-00001', cantidadRecibida: 25, cantidadDisponible: 20,
      fechaRecepcion: '2026-11-30', fechaVencimiento: '2027-02-28', anulado: false,
    }],
  },
  { nombre: 'Azúcar blanca', idCategoria: 2, idUnidadMedida: 1, stockMinimo: 20, recetas: 1 },
  { nombre: 'Huevos (enteros, claras, yemas)', idCategoria: 4, idUnidadMedida: 5, stockMinimo: 60 },
]

export class InsumoRepositoryInMemory {
  constructor({ categoriaRepository, catalogoRepository }, semilla = SEMILLA) {
    this.categorias = categoriaRepository
    this.catalogo = catalogoRepository
    this.datos = semilla.map((i, n) => ({
      id: n + 1, activo: true, costoMaximo: null, compras: 0, recetas: 0, lotes: [], ...i,
    }))
    this.siguienteId = this.datos.length + 1
  }

  // Agrega los nombres de categoría y unidad, como el JOIN de Postgres
  async completar(insumo) {
    if (!insumo) return null
    const [categoria, unidades] = await Promise.all([
      this.categorias.buscarPorId(insumo.idCategoria),
      this.catalogo.unidades(),
    ])
    return {
      ...structuredClone(insumo),
      categoria: categoria?.nombre ?? null,
      unidad: unidades.find((u) => u.id === insumo.idUnidadMedida)?.abreviatura ?? null,
    }
  }

  async listar() {
    return Promise.all([...this.datos].sort((a, b) => a.id - b.id).map((i) => this.completar(i)))
  }

  async buscarPorId(id) {
    return this.completar(this.datos.find((x) => x.id === Number(id)))
  }

  async buscarPorNombre(nombre) {
    return this.completar(this.datos.find((x) => claveNombreInsumo(x.nombre) === claveNombreInsumo(nombre)))
  }

  async crear({ nombre, idCategoria, idUnidadMedida, stockMinimo, activo }) {
    const nuevo = {
      id: this.siguienteId++, nombre, idCategoria, idUnidadMedida, stockMinimo, activo,
      costoMaximo: null, compras: 0, recetas: 0, lotes: [],
    }
    this.datos.push(nuevo)
    return this.completar(nuevo)
  }

  async actualizar(id, { nombre, idCategoria, idUnidadMedida, stockMinimo, activo }) {
    const i = this.datos.find((x) => x.id === Number(id))
    Object.assign(i, { nombre, idCategoria, idUnidadMedida, stockMinimo, activo })
    return this.completar(i)
  }

  async eliminar(id) {
    this.datos = this.datos.filter((x) => x.id !== Number(id))
  }

  // ---- Solo en memoria: lo que en Postgres hace CompraRepositoryPostgres con tb_lote ----

  // Crea el lote de una línea de compra, suma la compra y sube el costo máximo si hace falta
  agregarLote(idInsumo, { idCompra, cantidad, fechaFactura, fechaVencimiento, costoNeto }) {
    const insumo = this.datos.find((x) => x.id === Number(idInsumo))
    const id = Math.max(0, ...this.datos.flatMap((i) => i.lotes.map((l) => l.id))) + 1
    const lote = {
      id, idCompra, codigoLote: `LT-${fechaFactura.replaceAll('-', '')}-${String(id).padStart(5, '0')}`,
      cantidadRecibida: cantidad, cantidadDisponible: cantidad, fechaRecepcion: fechaFactura, fechaVencimiento,
      anulado: false,
    }
    insumo.lotes.push(lote)
    insumo.compras += 1
    insumo.costoMaximo = Math.max(insumo.costoMaximo ?? 0, costoNeto)
    return { ...lote }
  }

  // Los lotes de una compra anulada quedan como historial y dejan de contar en el stock
  anularLotes(idCompra) {
    for (const insumo of this.datos) {
      for (const lote of insumo.lotes) if (lote.idCompra === idCompra) lote.anulado = true
    }
  }
}

// El código del lote se arma con la fecha de la factura y el id del lote: LT-20261130-00001
const SELECT_INSUMO = `
  SELECT i.id_insumo AS id, i.nombre, i.id_categoria AS "idCategoria", c.nombre AS categoria,
         i.id_unidad_medida AS "idUnidadMedida", u.abreviatura AS unidad,
         i.stock_minimo AS "stockMinimo", i.costo_maximo AS "costoMaximo", i.estado AS activo,
         (SELECT count(*) FROM tb_detalle_compra d WHERE d.id_insumo = i.id_insumo) AS compras,
         (SELECT count(*) FROM tb_detalle_fichas f WHERE f.id_insumo = i.id_insumo) AS recetas,
         COALESCE((
           SELECT json_agg(json_build_object(
                    'id', l.id_lote,
                    'idCompra', d.id_compra,
                    'codigoLote', 'LT-' || to_char(co.fecha_factura, 'YYYYMMDD') || '-' || lpad(l.id_lote::text, 5, '0'),
                    'cantidadRecibida', d.cantidad_comprada,
                    'cantidadDisponible', l.cantidad_disponible,
                    'fechaRecepcion', to_char(co.fecha_factura, 'YYYY-MM-DD'),
                    'fechaVencimiento', to_char(l.fecha_vencimiento, 'YYYY-MM-DD'),
                    'anulado', co.estado = 'anulada'
                  ) ORDER BY l.id_lote)
           FROM tb_lote l
           JOIN tb_detalle_compra d ON d.id_detalle_compra = l.id_detalle_compra
           JOIN tb_compras co ON co.id_compra = d.id_compra
           WHERE d.id_insumo = i.id_insumo
         ), '[]'::json) AS lotes
  FROM tb_insumo i
  JOIN tb_categorias c ON c.id_categoria = i.id_categoria
  JOIN tb_unidad_medida u ON u.id_unidad_medida = i.id_unidad_medida`

const REPETIDO = '23505'
const EN_USO = '23503'

export class InsumoRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async listar() {
    const { rows } = await this.db.consulta(`${SELECT_INSUMO} ORDER BY i.id_insumo`)
    return rows
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_INSUMO} WHERE i.id_insumo = $1`, [id])
    return rows[0] ?? null
  }

  async buscarPorNombre(nombre) {
    const { rows } = await this.db.consulta(
      `${SELECT_INSUMO} WHERE lower(regexp_replace(trim(i.nombre), '\\s+', ' ', 'g')) = lower($1) LIMIT 1`,
      [nombre]
    )
    return rows[0] ?? null
  }

  async crear({ nombre, idCategoria, idUnidadMedida, stockMinimo, activo }) {
    try {
      const { rows } = await this.db.consulta(
        `INSERT INTO tb_insumo (nombre, id_categoria, id_unidad_medida, stock_minimo, estado)
         VALUES ($1, $2, $3, $4, $5) RETURNING id_insumo`,
        [nombre, idCategoria, idUnidadMedida, stockMinimo, activo]
      )
      return this.buscarPorId(rows[0].id_insumo)
    } catch (err) {
      throw traducir(err, nombre)
    }
  }

  async actualizar(id, { nombre, idCategoria, idUnidadMedida, stockMinimo, activo }) {
    try {
      await this.db.consulta(
        `UPDATE tb_insumo SET nombre = $2, id_categoria = $3, id_unidad_medida = $4, stock_minimo = $5, estado = $6
         WHERE id_insumo = $1`,
        [id, nombre, idCategoria, idUnidadMedida, stockMinimo, activo]
      )
      return this.buscarPorId(id)
    } catch (err) {
      throw traducir(err, nombre)
    }
  }

  async eliminar(id) {
    try {
      await this.db.consulta('DELETE FROM tb_insumo WHERE id_insumo = $1', [id])
    } catch (err) {
      throw traducir(err)
    }
  }
}

function traducir(err, nombre) {
  if (err.code === REPETIDO) return new ConflictError(`Ya existe el insumo "${nombre}"`)
  if (err.code === EN_USO) return new ConflictError('El insumo tiene compras o recetas: desactívalo en lugar de eliminarlo')
  return err
}
