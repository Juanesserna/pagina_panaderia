// Compras y lotes por HTTP. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL (ver tests/db.test.js)
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { hoyColombia } from '../src/domain/compras/Compra.js'
import { CategoriaRepositoryInMemory } from '../src/infrastructure/categorias/CategoriaRepositoryInMemory.js'
import { CatalogoRepositoryInMemory } from '../src/infrastructure/catalogos/CatalogoRepositories.js'
import { InsumoRepositoryInMemory } from '../src/infrastructure/insumos/InsumoRepositories.js'
import { CompraRepositoryPostgres } from '../src/infrastructure/compras/CompraRepositories.js'

const sufijo = String(Date.now()).slice(-7)
const HOY = hoyColombia()
const enDias = (dias) => {
  const [y, m, d] = HOY.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10)
}

// En memoria se arman los repositorios aquí para poder "gastar" un lote (eso lo hará Producción)
function contenedorMemoria() {
  const categoriaRepository = new CategoriaRepositoryInMemory()
  const catalogoRepository = new CatalogoRepositoryInMemory()
  const insumoRepository = new InsumoRepositoryInMemory({ categoriaRepository, catalogoRepository })
  const usarLote = async (idLote, cantidad) => {
    const lote = insumoRepository.datos.flatMap((i) => i.lotes).find((l) => l.id === idLote)
    lote.cantidadDisponible -= cantidad
  }
  return { overrides: { db: null, categoriaRepository, catalogoRepository, insumoRepository }, usarLote }
}

function contenedorPostgres(db) {
  const usarLote = (idLote, cantidad) =>
    db.consulta('UPDATE tb_lote SET cantidad_disponible = cantidad_disponible - $2 WHERE id_lote = $1', [idLote, cantidad])
  return { overrides: { db }, usarLote }
}

async function preparar({ overrides }) {
  const app = await createApp(await buildContainer(overrides))
  const login = await request(app).post('/api/auth/login')
    .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
  const auth = { Authorization: `Bearer ${login.body.token}` }
  const api = {
    get: (url) => request(app).get(url).set(auth),
    post: (url, body) => request(app).post(url).set(auth).send(body),
    put: (url, body) => request(app).put(url).set(auth).send(body),
    patch: (url, body) => request(app).patch(url).set(auth).send(body),
    delete: (url) => request(app).delete(url).set(auth),
  }
  return { app, api }
}

function pruebas(nombre, armar, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let api
    let usarLote
    let proveedor
    let insumoA
    let insumoB
    let n = 0
    const factura = () => `T-${sufijo}-${++n}`

    test.before(async () => {
      const armado = armar()
      usarLote = armado.usarLote
      ;({ app, api } = await preparar(armado))

      // Proveedor e insumos propios de la prueba (empiezan sin compras ni stock)
      proveedor = (await api.post('/api/proveedores', {
        nombre: `Proveedor compras ${sufijo}`, nit: `8${sufijo}1`, nombreContacto: 'Ana Prueba',
        telefono: '604 555 0199', email: `compras${sufijo}@ejemplo.com`, direccion: 'Calle 10 # 43A-55',
      })).body
      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      const categoria = categorias.body.find((c) => c.tipo === 'insumo' && c.activa)
      const unidad = (abrev) => unidades.body.find((u) => u.abreviatura === abrev).id
      insumoA = (await api.post('/api/insumos', { nombre: `Harina compras ${sufijo}`, idCategoria: categoria.id, idUnidadMedida: unidad('kg') })).body
      insumoB = (await api.post('/api/insumos', { nombre: `Huevos compras ${sufijo}`, idCategoria: categoria.id, idUnidadMedida: unidad('und') })).body
    })

    const linea = (insumo, extra = {}) => ({
      idInsumo: insumo.id, cantidad: 10, valorUnitario: 2000, descuento: 0, fechaVencimiento: enDias(30), ...extra,
    })
    const compraBase = (extra = {}) => ({
      idProveedor: proveedor.id, numeroFactura: factura(), fechaFactura: HOY, horaFactura: '08:30',
      descuento: 0, ivaTotal: 0, notas: 'Prueba', detalle: [linea(insumoA)], ...extra,
    })
    const insumo = async (id) => (await api.get(`/api/insumos/${id}`)).body

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/compras')).status, 401)
    })

    test('Registrar: totales, un lote por línea, stock y costo máximo en Insumos', async () => {
      const antesA = await insumo(insumoA.id)
      const r = await api.post('/api/compras', compraBase({
        descuento: 10,
        ivaTotal: 1900,
        detalle: [linea(insumoA, { descuento: 10 }), linea(insumoB, { cantidad: 5, valorUnitario: 1000 })],
      }))
      assert.equal(r.status, 201, JSON.stringify(r.body))
      const c = r.body
      assert.equal(c.estado, 'registrada')
      assert.equal(c.proveedor, proveedor.nombre)
      assert.equal(c.fechaFactura, HOY)
      assert.equal(c.horaFactura, '08:30')
      // 10 × 2000 − 10 % = 18000; 5 × 1000 = 5000 → 23000 − 10 % + 1900 = 22600
      assert.deepEqual(c.detalle.map((l) => l.subtotal), [18000, 5000])
      assert.equal(c.subtotal, 23000)
      assert.equal(c.total, 22600)
      for (const l of c.detalle) {
        assert.ok(l.idLote)
        assert.match(l.codigoLote, /^LT-\d{8}-\d{5}$/)
        assert.equal(l.cantidadDisponible, l.cantidad)
      }
      assert.equal(c.detalle[1].unidad, 'und')

      const despuesA = await insumo(insumoA.id)
      assert.equal(despuesA.stockActual, antesA.stockActual + 10)
      assert.equal(despuesA.costoMaximo, 1800) // costo neto con el descuento de la línea
      assert.equal(despuesA.compras, antesA.compras + 1)
      assert.equal(despuesA.lotes.at(-1).codigoLote, c.detalle[0].codigoLote)
      assert.equal((await api.get(`/api/proveedores/${proveedor.id}`)).body.compras > 0, true)

      // Un costo más bajo no baja el costo máximo
      await api.post('/api/compras', compraBase({ detalle: [linea(insumoA, { valorUnitario: 500 })] }))
      assert.equal((await insumo(insumoA.id)).costoMaximo, 1800)
    })

    test('Listar y ver: la más reciente primero', async () => {
      const { body } = await api.post('/api/compras', compraBase())
      const lista = await api.get('/api/compras')
      assert.equal(lista.status, 200)
      assert.equal(lista.body[0].id, body.id)
      const una = await api.get(`/api/compras/${body.id}`)
      assert.equal(una.body.total, 20000)
    })

    test('Factura repetida del mismo proveedor (mayúsculas y espacios) → 409', async () => {
      const numero = `Fac ${sufijo}`
      assert.equal((await api.post('/api/compras', compraBase({ numeroFactura: numero }))).status, 201)
      const r = await api.post('/api/compras', compraBase({ numeroFactura: `  FAC   ${sufijo} ` }))
      assert.equal(r.status, 409)
      assert.match(r.body.message, /factura/)
    })

    test('Validaciones → 400', async () => {
      const casos = [
        compraBase({ fechaFactura: enDias(1) }),
        compraBase({ fechaFactura: '2026-02-30' }),
        compraBase({ numeroFactura: '  ' }),
        compraBase({ descuento: 150 }),
        compraBase({ ivaTotal: -1 }),
        compraBase({ horaFactura: '25:00' }),
        compraBase({ detalle: [] }),
        compraBase({ detalle: [linea(insumoA, { cantidad: 0 })] }),
        compraBase({ detalle: [linea(insumoA, { valorUnitario: 0 })] }),
        compraBase({ detalle: [linea(insumoA, { fechaVencimiento: enDias(-1) })] }),
        compraBase({ detalle: [linea(insumoA, { descuento: -5 })] }),
        compraBase({ detalle: [linea(insumoA, { cantidad: 1e12 })] }),
        compraBase({ detalle: [linea({ id: 999999 })] }),
        compraBase({ idProveedor: 999999 }),
      ]
      for (const datos of casos) {
        const r = await api.post('/api/compras', datos)
        assert.equal(r.status, 400, `${JSON.stringify(datos)} → ${r.status} ${r.body.message}`)
      }
    })

    test('Proveedor o insumo inactivo → 400', async () => {
      const inactivo = (await api.post('/api/proveedores', {
        nombre: `Inactivo ${sufijo}`, nit: `7${sufijo}2`, nombreContacto: 'Ana Prueba', telefono: '604 555 0199',
        email: `inactivo${sufijo}@ejemplo.com`, direccion: 'Calle 10 # 43A-55', activo: false,
      })).body
      const r1 = await api.post('/api/compras', compraBase({ idProveedor: inactivo.id }))
      assert.equal(r1.status, 400)
      assert.match(r1.body.message, /inactivo/)

      await api.patch(`/api/insumos/${insumoB.id}/estado`, { activo: false })
      const r2 = await api.post('/api/compras', compraBase({ detalle: [linea(insumoB)] }))
      await api.patch(`/api/insumos/${insumoB.id}/estado`, { activo: true })
      assert.equal(r2.status, 400)
      assert.match(r2.body.message, /inactivo/)
    })

    test('Anular: el stock baja, el lote queda como historial y no se anula dos veces', async () => {
      const { body: compra } = await api.post('/api/compras', compraBase({ detalle: [linea(insumoB, { cantidad: 30 })] }))
      const antes = await insumo(insumoB.id)

      const r = await api.patch(`/api/compras/${compra.id}/estado`, { estado: 'anulada' })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'anulada')

      const despues = await insumo(insumoB.id)
      assert.equal(despues.stockActual, antes.stockActual - 30)
      const lote = despues.lotes.find((l) => l.id === compra.detalle[0].idLote)
      assert.equal(lote.anulado, true)
      assert.equal(lote.cantidadDisponible, 30)

      assert.equal((await api.patch(`/api/compras/${compra.id}/estado`, { estado: 'anulada' })).status, 409)
      // Solo se puede pasar a anulada
      assert.equal((await api.patch(`/api/compras/${compra.id}/estado`, { estado: 'registrada' })).status, 400)
    })

    test('No se anula si ya se usó parte de un lote → 409', async () => {
      const { body: compra } = await api.post('/api/compras', compraBase())
      await usarLote(compra.detalle[0].idLote, 1)
      const r = await api.patch(`/api/compras/${compra.id}/estado`, { estado: 'anulada' })
      assert.equal(r.status, 409)
      assert.match(r.body.message, /Ya se usó parte del lote/)
      assert.equal((await api.get(`/api/compras/${compra.id}`)).body.estado, 'registrada')
    })

    test('No hay editar ni eliminar', async () => {
      const { body } = await api.post('/api/compras', compraBase())
      assert.equal((await api.put(`/api/compras/${body.id}`, { notas: 'x' })).status, 404)
      assert.equal((await api.delete(`/api/compras/${body.id}`)).status, 404)
    })

    test('Id que no existe → 404; id inválido → 400', async () => {
      assert.equal((await api.get('/api/compras/999999')).status, 404)
      assert.equal((await api.get('/api/compras/abc')).status, 400)
      assert.equal((await api.patch('/api/compras/999999/estado', { estado: 'anulada' })).status, 404)
    })
  })
}

pruebas('Compras en memoria', contenedorMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
pruebas('Compras en PostgreSQL', () => contenedorPostgres(conDb()), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

describe('Compras en PostgreSQL: todo o nada', { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' }, () => {
  test('Si una línea falla no queda ni la compra, ni las otras líneas, ni sus lotes', async () => {
    const repo = new CompraRepositoryPostgres({ db: conDb() })
    const { rows: [proveedor] } = await db.consulta('SELECT id_proveedor FROM tb_proveedor ORDER BY id_proveedor LIMIT 1')
    const { rows: [insumo] } = await db.consulta('SELECT id_insumo, id_unidad_medida FROM tb_insumo ORDER BY id_insumo LIMIT 1')
    const lotesAntes = (await db.consulta('SELECT count(*) AS n FROM tb_lote')).rows[0].n
    const numero = `ROLLBACK-${sufijo}`
    const lineaOk = {
      idInsumo: insumo.id_insumo, idUnidadMedida: insumo.id_unidad_medida, cantidad: 1, valorUnitario: 100,
      descuento: 0, fechaVencimiento: enDias(10), costoNeto: 100,
    }
    // La segunda línea apunta a un insumo que no existe: falla la llave foránea a mitad de camino
    await assert.rejects(repo.registrar({
      idProveedor: proveedor.id_proveedor, numeroFactura: numero, fechaFactura: HOY, horaFactura: null,
      descuento: 0, ivaTotal: 0, notas: null, detalle: [lineaOk, { ...lineaOk, idInsumo: 999999 }],
    }))
    const compras = await db.consulta('SELECT count(*) AS n FROM tb_compras WHERE numero_factura = $1', [numero])
    assert.equal(compras.rows[0].n, 0)
    assert.equal((await db.consulta('SELECT count(*) AS n FROM tb_lote')).rows[0].n, lotesAntes)
  })
})

// Las compras no se eliminan por la API: en la base de pruebas se borran directo (con sus líneas y lotes)
test.after(async () => {
  if (!db) return
  await db.consulta(`DELETE FROM tb_compras WHERE numero_factura LIKE $1 OR numero_factura ILIKE $2`, [`T-${sufijo}-%`, `Fac ${sufijo}`])
  await db.consulta(`DELETE FROM tb_insumo WHERE nombre IN ($1, $2)`, [`Harina compras ${sufijo}`, `Huevos compras ${sufijo}`])
  await db.consulta(`DELETE FROM tb_proveedor WHERE nombre_empresa IN ($1, $2)`, [`Proveedor compras ${sufijo}`, `Inactivo ${sufijo}`])
  await db.cerrar()
})
