import { ConflictError, ValidationError } from '../../domain/shared/errors.js'
import { Producto } from '../../domain/productos/Producto.js'

// Productos en memoria (tests o desarrollo sin DATABASE_URL) y en PostgreSQL
// (tb_producto + tb_detalle_fichas + tb_producto_horario).
// Ambos devuelven objetos Producto con { id, nombre, idCategoria, categoria, tipo, esVendible, precio, stock,
// stockMinimo, cantMinimaProduccion, cantMaximaProduccion, estado, receta, imagen, unidadMedida,
// requiereProduccion, tiempoProduccion, produccionAutomatica, horariosProduccion }.
// Operaciones: buscarPorId · buscarPorNombre · buscarQueUsan · buscarConFiltros · guardar ·
// actualizar(producto, { receta }) · eliminar. El stock no se escribe aquí.

const clave = (nombre) => String(nombre ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
const copiar = (p, extra = {}) => new Producto({ ...structuredClone({ ...p }), ...extra }, { validar: false })

// Mismo cálculo que Producto.estadoEfectivo, para filtrar
const cumpleEstado = (p, estado) => p.estadoEfectivo === estado

const linea = (origen, idComponente, nombre, cantidad, unidad) => ({ origen, idComponente, nombre, cantidad, unidad })
const IMAGEN_EJEMPLO = 'https://placehold.co/600x400?text=Producto'

// Ids de categoría = CategoriaRepositoryInMemory (12 Repostería y pastelería, 13 Panadería, 14 Snacks)
// Ids de insumo = InsumoRepositoryInMemory (1 Harina, 2 Azúcar, 3 Huevos)
const SEMILLA = [
  { id: 1, unidadMedida: 'und', tiempoProduccion: 6, nombre: 'Pan Baguette', idCategoria: 13, precio: 3500, stock: 50, imagen: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800' },
  { id: 2, unidadMedida: 'und', tiempoProduccion: 6, nombre: 'Croissant de Mantequilla', idCategoria: 12, precio: 4500, stock: 30, imagen: 'https://images.unsplash.com/photo-1555507036-ab1a63daa8c3?w=800' },
  { id: 3, unidadMedida: 'und', tiempoProduccion: 40, nombre: 'Torta de Chocolate', idCategoria: 12, precio: 45000, stock: 5, imagen: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=800' },
  {
    id: 4, unidadMedida: 'kg', tiempoProduccion: 30, nombre: 'Masa dulce', idCategoria: 13, tipo: 'INTERMEDIO', esVendible: false, stock: 20,
    receta: [linea('INSUMO', 1, 'Harina de trigo (común y para pastelería)', 1000, 'g'), linea('INSUMO', 2, 'Azúcar blanca', 200, 'g')],
  },
  {
    id: 5, unidadMedida: 'kg', tiempoProduccion: 20, nombre: 'Masa de buñuelos', idCategoria: 14, tipo: 'INTERMEDIO', esVendible: true, precio: 8000, stock: 15, imagen: IMAGEN_EJEMPLO,
    receta: [linea('INSUMO', 1, 'Harina de trigo (común y para pastelería)', 1000, 'g'), linea('INSUMO', 3, 'Huevos (enteros, claras, yemas)', 2, 'und')],
  },
  {
    id: 6, unidadMedida: 'und', tiempoProduccion: 15, nombre: 'Pastel de guayaba', idCategoria: 12, precio: 4500, stock: 12, imagen: IMAGEN_EJEMPLO,
    receta: [linea('PRODUCTO', 4, 'Masa dulce', 80, 'g'), linea('INSUMO', 2, 'Azúcar blanca', 30, 'g')],
  },
  {
    id: 7, unidadMedida: 'und', tiempoProduccion: 3, produccionAutomatica: true, horariosProduccion: ['Mañana'], nombre: 'Buñuelo frito', idCategoria: 14, precio: 2000, stock: 40, imagen: IMAGEN_EJEMPLO,
    receta: [linea('PRODUCTO', 5, 'Masa de buñuelos', 60, 'g')],
  },
]

export class ProductoRepositoryInMemory {
  constructor({ categoriaRepository }, semilla = SEMILLA) {
    this.categorias = categoriaRepository
    this.productos = semilla.map((p) => new Producto(p, { validar: false }))
    this.siguienteId = Math.max(0, ...this.productos.map((p) => p.id)) + 1
  }

  // Copia con el nombre de la categoría, como el JOIN de Postgres
  async completar(producto) {
    if (!producto) return null
    const categoria = await this.categorias.buscarPorId(producto.idCategoria)
    return copiar(producto, { categoria: categoria?.nombre ?? null })
  }

  async buscarPorId(id) {
    return this.completar(this.productos.find((p) => p.id === Number(id)))
  }

  async buscarPorNombre(nombre) {
    return this.completar(this.productos.find((p) => clave(p.nombre) === clave(nombre)))
  }

  // Productos cuya receta contiene a este producto como componente
  async buscarQueUsan(idProducto) {
    return Promise.all(this.productos.filter((p) => p.usaComponente(idProducto)).map((p) => this.completar(p)))
  }

  async buscarConFiltros({ buscar, idCategoria, estado, tipo, esVendible, pagina, limite }) {
    const pag = Number(pagina) || 1
    const lim = Number(limite) || 10
    let resultado = [...this.productos].sort((a, b) => a.id - b.id)

    if (buscar) {
      const termino = clave(buscar)
      resultado = resultado.filter((p) => clave(p.nombre).includes(termino) || String(p.id) === termino)
      // El producto con ese id va primero (si no, otros con esos dígitos en el nombre lo pasan a otra página)
      resultado.sort((a, b) => Number(String(b.id) === termino) - Number(String(a.id) === termino))
    }
    if (idCategoria) resultado = resultado.filter((p) => p.idCategoria === Number(idCategoria))
    if (estado) resultado = resultado.filter((p) => cumpleEstado(p, estado))
    if (tipo) resultado = resultado.filter((p) => p.tipo === tipo)
    if (esVendible !== undefined && esVendible !== '') {
      const valor = esVendible === true || esVendible === 'true'
      resultado = resultado.filter((p) => p.esVendible === valor)
    }

    const total = resultado.length
    const inicio = (pag - 1) * lim
    return {
      datos: await Promise.all(resultado.slice(inicio, inicio + lim).map((p) => this.completar(p))),
      total,
      pagina: pag,
      totalPaginas: Math.ceil(total / lim),
    }
  }

  async guardar(producto) {
    const nuevo = copiar(producto, { id: this.siguienteId++, stock: 0 })
    this.productos.push(nuevo)
    return this.completar(nuevo)
  }

  // El stock guardado se conserva: aquí no se escribe
  async actualizar(producto) {
    const index = this.productos.findIndex((p) => p.id === producto.id)
    this.productos[index] = copiar(producto, { stock: this.productos[index].stock })
    return this.completar(this.productos[index])
  }

  async eliminar(id) {
    this.productos = this.productos.filter((p) => p.id !== Number(id))
  }
}

// ---------------------------------------------------------------------------------------------

const SELECT_PRODUCTO = `
  SELECT p.id_producto AS id, p.nombre, p.id_categoria AS "idCategoria", c.nombre AS categoria,
         upper(p.tipo) AS tipo, p.vendible AS "esVendible", p.precio, p.stock_actual AS stock,
         p.stock_minimo AS "stockMinimo", p.min_produccion AS "cantMinimaProduccion",
         p.max_produccion AS "cantMaximaProduccion",
         CASE WHEN p.estado THEN 'ACTIVO' ELSE 'INACTIVO' END AS estado,
         p.url_imagen AS imagen, u.abreviatura AS "unidadMedida",
         p.requiere_produccion AS "requiereProduccion", p.tiempo_produccion AS "tiempoProduccion",
         p.produccion_automatica AS "produccionAutomatica",
         COALESCE((
           SELECT json_agg(h.descripcion ORDER BY h.hora_inicio)
           FROM tb_producto_horario ph
           JOIN tb_horario h ON h.id_horario = ph.id_horario
           WHERE ph.id_producto = p.id_producto
         ), '[]'::json) AS "horariosProduccion",
         COALESCE((
           SELECT json_agg(json_build_object(
                    'origen', CASE WHEN f.id_insumo IS NOT NULL THEN 'INSUMO' ELSE 'PRODUCTO' END,
                    'idComponente', COALESCE(f.id_insumo, f.id_producto_componente),
                    'nombre', COALESCE(i.nombre, pc.nombre),
                    'cantidad', f.cantidad,
                    'unidad', uf.abreviatura
                  ) ORDER BY f.id_detalle_ficha)
           FROM tb_detalle_fichas f
           LEFT JOIN tb_insumo i   ON i.id_insumo    = f.id_insumo
           LEFT JOIN tb_producto pc ON pc.id_producto = f.id_producto_componente
           JOIN tb_unidad_medida uf ON uf.id_unidad_medida = f.id_unidad_medida
           WHERE f.id_producto = p.id_producto
         ), '[]'::json) AS receta
  FROM tb_producto p
  JOIN tb_categorias    c ON c.id_categoria     = p.id_categoria
  JOIN tb_unidad_medida u ON u.id_unidad_medida = p.id_unidad_medida`

// Estado mostrado (igual que Producto.estadoEfectivo y vw_producto_listado)
const FILTRO_ESTADO = {
  INACTIVO: 'NOT p.estado',
  AGOTADO: 'p.estado AND p.stock_actual <= 0',
  STOCK_BAJO: 'p.estado AND p.stock_actual > 0 AND p.stock_actual <= p.stock_minimo',
  ACTIVO: 'p.estado AND p.stock_actual > p.stock_minimo',
}

const REPETIDO = '23505' // unique_violation
const EN_USO = '23503' // foreign_key_violation
const REGLA = 'P0001' // RAISE EXCEPTION de los triggers de 06_triggers_productos.sql

const desdeFila = (fila) => new Producto(fila, { validar: false })

const unidadId = (n) => `(SELECT id_unidad_medida FROM tb_unidad_medida WHERE abreviatura = $${n})`

export class ProductoRepositoryPostgres {
  constructor({ db }) {
    this.db = db
  }

  async buscarPorId(id) {
    const { rows } = await this.db.consulta(`${SELECT_PRODUCTO} WHERE p.id_producto = $1`, [id])
    return rows[0] ? desdeFila(rows[0]) : null
  }

  async buscarPorNombre(nombre) {
    const { rows } = await this.db.consulta(
      `${SELECT_PRODUCTO} WHERE lower(regexp_replace(trim(p.nombre), '\\s+', ' ', 'g')) = lower($1) LIMIT 1`,
      [String(nombre).trim().replace(/\s+/g, ' ')]
    )
    return rows[0] ? desdeFila(rows[0]) : null
  }

  async buscarQueUsan(idProducto) {
    const { rows } = await this.db.consulta(
      `${SELECT_PRODUCTO}
       WHERE EXISTS (SELECT 1 FROM tb_detalle_fichas f WHERE f.id_producto = p.id_producto AND f.id_producto_componente = $1)
       ORDER BY p.id_producto`,
      [idProducto]
    )
    return rows.map(desdeFila)
  }

  async buscarConFiltros({ buscar, idCategoria, estado, tipo, esVendible, pagina, limite }) {
    const pag = Number(pagina) || 1
    const lim = Number(limite) || 10
    const condiciones = []
    const params = []
    const param = (valor) => { params.push(valor); return `$${params.length}` }

    let primeroElId = ''

    if (buscar) {
      const termino = String(buscar).trim()
      const idBuscado = /^\d{1,9}$/.test(termino) ? param(Number(termino)) : null
      const porId = idBuscado ? ` OR p.id_producto = ${idBuscado}` : ''
      condiciones.push(`(p.nombre ILIKE ${param(`%${termino.replace(/[\\%_]/g, '\\$&')}%`)}${porId})`)
      // El producto con ese id va primero (si no, otros con esos dígitos en el nombre lo pasan a otra página)
      if (idBuscado) primeroElId = `(p.id_producto = ${idBuscado}) DESC, `
    }
    if (idCategoria) condiciones.push(`p.id_categoria = ${param(Number(idCategoria))}`)
    if (estado && FILTRO_ESTADO[estado]) condiciones.push(`(${FILTRO_ESTADO[estado]})`)
    if (tipo) condiciones.push(`p.tipo = ${param(String(tipo).toLowerCase())}`)
    if (esVendible !== undefined && esVendible !== '') {
      condiciones.push(`p.vendible = ${param(esVendible === true || esVendible === 'true')}`)
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''

    const { rows: [{ total }] } = await this.db.consulta(
      `SELECT count(*) AS total FROM tb_producto p ${where}`, params
    )
    const { rows } = await this.db.consulta(
      `${SELECT_PRODUCTO} ${where} ORDER BY ${primeroElId}p.id_producto LIMIT ${param(lim)} OFFSET ${param((pag - 1) * lim)}`,
      params
    )
    return { datos: rows.map(desdeFila), total, pagina: pag, totalPaginas: Math.ceil(total / lim) }
  }

  // Producto, ficha y franjas en una sola transacción: se guarda todo o nada
  async guardar(producto) {
    try {
      const id = await this.db.conTransaccion(async (tx) => {
        const { rows } = await tx.query(
          `INSERT INTO tb_producto
             (nombre, precio, stock_actual, stock_minimo, min_produccion, max_produccion, estado, tipo, vendible,
              requiere_produccion, tiempo_produccion, produccion_automatica, url_imagen, id_categoria, id_unidad_medida)
           VALUES ($1, $2, 0, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, ${unidadId(14)})
           RETURNING id_producto`,
          [...columnas(producto), producto.tipo.toLowerCase(), producto.esVendible, ...columnasProduccion(producto)]
        )
        const idNuevo = rows[0].id_producto
        await escribirReceta(tx, idNuevo, producto.receta)
        await escribirFranjas(tx, idNuevo, producto.horariosProduccion)
        return idNuevo
      })
      return this.buscarPorId(id)
    } catch (err) {
      throw traducir(err, producto.nombre)
    }
  }

  // Actualiza datos y franjas; la ficha solo se reescribe si cambió. El stock y el tipo no se tocan.
  async actualizar(producto, { receta = true } = {}) {
    try {
      await this.db.conTransaccion(async (tx) => {
        await tx.query(
          `UPDATE tb_producto SET nombre = $1, precio = $2, stock_minimo = $3, min_produccion = $4, max_produccion = $5,
                  estado = $6, vendible = $7, requiere_produccion = $8, tiempo_produccion = $9,
                  produccion_automatica = $10, url_imagen = $11, id_categoria = $12, id_unidad_medida = ${unidadId(13)}
           WHERE id_producto = $14`,
          [...columnas(producto), producto.esVendible, ...columnasProduccion(producto), producto.id]
        )
        if (receta) {
          await tx.query('DELETE FROM tb_detalle_fichas WHERE id_producto = $1', [producto.id])
          await escribirReceta(tx, producto.id, producto.receta)
        }
        await tx.query('DELETE FROM tb_producto_horario WHERE id_producto = $1', [producto.id])
        await escribirFranjas(tx, producto.id, producto.horariosProduccion)
      })
      return this.buscarPorId(producto.id)
    } catch (err) {
      throw traducir(err, producto.nombre)
    }
  }

  async eliminar(id) {
    try {
      await this.db.consulta('DELETE FROM tb_producto WHERE id_producto = $1', [id])
    } catch (err) {
      if (err.code === EN_USO) {
        throw new ConflictError('El producto ya tiene ventas, pedidos u órdenes de producción: inactívalo en lugar de eliminarlo.')
      }
      throw traducir(err)
    }
  }
}

// $1..$6: nombre, precio, stock mínimo, mínimo y máximo de producción, estado
const columnas = (p) => [
  p.nombre, p.esVendible ? p.precio : 0, p.stockMinimo, p.cantMinimaProduccion, p.cantMaximaProduccion,
  p.estado === 'ACTIVO',
]
// requiere producción, tiempo, automática, imagen, categoría, unidad
const columnasProduccion = (p) => [
  p.requiereProduccion, p.tiempoProduccion, p.produccionAutomatica, p.esVendible ? p.imagen : null,
  p.idCategoria, p.unidadMedida,
]

async function escribirReceta(tx, idProducto, receta) {
  for (const l of receta) {
    await tx.query(
      `INSERT INTO tb_detalle_fichas (id_producto, id_insumo, id_producto_componente, cantidad, id_unidad_medida)
       VALUES ($1, $2, $3, $4, ${unidadId(5)})`,
      [idProducto, l.origen === 'INSUMO' ? l.idComponente : null, l.origen === 'PRODUCTO' ? l.idComponente : null,
        l.cantidad, l.unidad]
    )
  }
}

async function escribirFranjas(tx, idProducto, franjas) {
  if (franjas.length === 0) return
  await tx.query(
    `INSERT INTO tb_producto_horario (id_producto, id_horario)
     SELECT $1, id_horario FROM tb_horario WHERE descripcion = ANY($2::text[])`,
    [idProducto, franjas]
  )
}

function traducir(err, nombre) {
  if (err.code === REPETIDO) return new ConflictError(`Ya existe un producto con el nombre "${nombre}".`)
  // Los triggers repiten las reglas del backend: si alguna salta, el mensaje ya es claro
  if (err.code === REGLA) return new ValidationError(err.message)
  return err
}
