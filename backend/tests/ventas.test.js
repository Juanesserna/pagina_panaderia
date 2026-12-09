// Ventas del panel y clientes por HTTP. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
// Escenario: Pan venta (1.500, stock 10) y Torta venta (20.000, stock 2), más un producto inactivo.
// El stock se pone directo en el repositorio o la tabla: en la app solo sube al completar una orden.
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { AlmacenArchivosMemoria } from '../src/infrastructure/archivos/AlmacenArchivos.js'
import { sufijoDePersona } from './nombres.js'
import { borrarCuentas, sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const persona = sufijoDePersona(sufijo)
const IMG = 'https://placehold.co/600x400?text=Pan'
const PASSWORD = process.env.SEED_ADMIN_PASSWORD
// PNG de 1×1 válido y uno falso (dice PNG pero no lo es)
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const FALSO = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`


function pruebas(nombre, overrides, ponerStock, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let sesion
    let api
    let container
    let pan
    let torta
    let inactivo
    let cliente
    let venta
    const n = (texto) => `${texto} ${sufijo}`
    const stock = async (p) => (await api.get(`/api/productos/${p.id}`)).body.stock

    test.before(async () => {
      container = await buildContainer({ ...overrides(), almacenArchivos: new AlmacenArchivosMemoria() })
      app = await createApp(container)
      sesion = {
        vendedor: await sesionDe(app, container, 'Vendedor', persona, sufijo),
        cliente: await sesionDe(app, container, 'Cliente', persona, sufijo),
      }
      const login = await request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: PASSWORD })
      const auth = { Authorization: `Bearer ${login.body.token}` }
      api = {
        get: (url) => request(app).get(url).set(auth),
        post: (url, body) => request(app).post(url).set(auth).send(body),
        put: (url, body) => request(app).put(url).set(auth).send(body),
        patch: (url, body) => request(app).patch(url).set(auth).send(body),
      }

      const categorias = await api.get('/api/categorias')
      const catProducto = categorias.body.find((c) => c.tipo === 'producto' && c.activa)
      const producto = async (nombreProducto, precio, extra = {}) => (await api.post('/api/productos', {
        nombre: n(nombreProducto), idCategoria: catProducto.id, precio, imagen: IMG, requiereProduccion: false, ...extra,
      })).body
      pan = await producto('Pan venta', 1500)
      torta = await producto('Torta venta', 20000)
      inactivo = await producto('Inactivo venta', 1000, { estado: 'INACTIVO' })
      assert.ok(pan.id && torta.id && inactivo.id)
      await ponerStock(container, pan.id, 10)
      await ponerStock(container, torta.id, 2)
    })

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/ventas')).status, 401)
      assert.equal((await request(app).get('/api/clientes')).status, 401)
    })

    // ---- Clientes ----

    test('Clientes: crear, buscar sin tildes ni mayúsculas, y el genérico va primero', async () => {
      const r = await api.post('/api/clientes', { nombre: `  josé   PÉREZ ${persona} `, tipoDocumento: 'CC', numeroDocumento: `9${sufijo}` })
      assert.equal(r.status, 201)
      cliente = r.body
      assert.equal(cliente.nombre, `José Pérez ${persona}`)
      assert.equal(cliente.generico, false)

      const busqueda = await api.get(`/api/clientes?buscar=${encodeURIComponent(`jose perez ${persona}`.toLowerCase())}`)
      assert.deepEqual(busqueda.body.map((c) => c.id), [cliente.id])
      const porDocumento = await api.get(`/api/clientes?buscar=9${sufijo}`)
      assert.ok(porDocumento.body.some((c) => c.id === cliente.id))
      const todos = await api.get('/api/clientes?limite=5')
      assert.equal(todos.body[0].generico, true)
    })

    test('Clientes: documento repetido → 409; formato inválido → 400', async () => {
      const repetido = await api.post('/api/clientes', { nombre: 'Otro', tipoDocumento: 'CC', numeroDocumento: `9${sufijo}` })
      assert.equal(repetido.status, 409)
      assert.equal((await api.post('/api/clientes', { nombre: 'Ana', tipoDocumento: 'CC', numeroDocumento: '12AB' })).status, 400)
      assert.equal((await api.post('/api/clientes', { nombre: 'Ana', tipoDocumento: 'NN', numeroDocumento: '12345' })).status, 400)
      assert.equal((await api.post('/api/clientes', { nombre: 'A', tipoDocumento: 'CC', numeroDocumento: '12345' })).status, 400)
    })

    // ---- Ventas ----

    test('Catálogo: solo productos activos y vendibles, con precio y stock', async () => {
      const r = await api.get('/api/ventas/catalogo')
      assert.equal(r.status, 200)
      const delPan = r.body.find((p) => p.id === pan.id)
      assert.equal(delPan.precio, 1500)
      assert.equal(delPan.stock, 10)
      assert.ok(!r.body.some((p) => p.id === inactivo.id))
    })

    test('Crear: precio del producto, total, cliente y descuenta el stock', async () => {
      const r = await api.post('/api/ventas', {
        idCliente: cliente.id, metodo: 'efectivo',
        items: [{ idProducto: pan.id, cantidad: 4 }, { idProducto: torta.id, cantidad: 1 }],
      })
      assert.equal(r.status, 201)
      venta = r.body
      assert.equal(venta.canal, 'presencial')
      assert.equal(venta.estado, 'pendiente')
      assert.equal(venta.cliente.id, cliente.id)
      assert.equal(venta.total, 4 * 1500 + 20000)
      assert.equal(venta.productos, 5)
      assert.equal(venta.pagosPermitidos, 1)
      assert.deepEqual(venta.historial.map((h) => h.estado), ['pendiente'])
      assert.equal(await stock(pan), 6)
      assert.equal(await stock(torta), 1)
    })

    test('Sin cliente → cliente genérico', async () => {
      const r = await api.post('/api/ventas', { metodo: 'tarjeta', items: [{ idProducto: pan.id, cantidad: 1 }] })
      assert.equal(r.status, 201)
      assert.equal(r.body.cliente.generico, true)
      assert.equal(await stock(pan), 5)
    })

    test('Si el stock no alcanza → 409 con los faltantes y nada cambia', async () => {
      const antes = (await api.get('/api/ventas')).body.length
      const r = await api.post('/api/ventas', {
        metodo: 'efectivo', items: [{ idProducto: pan.id, cantidad: 2 }, { idProducto: torta.id, cantidad: 3 }],
      })
      assert.equal(r.status, 409)
      assert.match(r.body.message, new RegExp(n('Torta venta')))
      assert.deepEqual(r.body.details.map((d) => [d.disponible, d.pedido]), [[1, 3]])
      assert.equal(await stock(pan), 5)
      assert.equal(await stock(torta), 1)
      assert.equal((await api.get('/api/ventas')).body.length, antes)
    })

    test('Producto inactivo, método inválido o producto repetido → 400', async () => {
      assert.equal((await api.post('/api/ventas', { metodo: 'efectivo', items: [{ idProducto: inactivo.id, cantidad: 1 }] })).status, 400)
      assert.equal((await api.post('/api/ventas', { metodo: 'cheque', items: [{ idProducto: pan.id, cantidad: 1 }] })).status, 400)
      const repetido = await api.post('/api/ventas', {
        metodo: 'efectivo', items: [{ idProducto: pan.id, cantidad: 1 }, { idProducto: pan.id, cantidad: 1 }],
      })
      assert.equal(repetido.status, 400)
    })

    test('Comprobante: imagen falsa → 400; PNG se guarda y el detalle trae un enlace', async () => {
      assert.equal((await api.put(`/api/ventas/${venta.id}/comprobantes/1`, { imagen: FALSO })).status, 400)
      assert.equal((await api.put(`/api/ventas/${venta.id}/comprobantes/2`, { imagen: PNG })).status, 400) // pago único
      const r = await api.put(`/api/ventas/${venta.id}/comprobantes/1`, { imagen: PNG })
      assert.equal(r.status, 200)
      assert.equal(r.body.comprobantes.length, 1)
      assert.match(r.body.comprobantes[0].url, /^data:image\/png;base64,/)
      assert.equal(r.body.estado, 'pendiente') // con un solo pago no queda "pago parcial"

      // Reemplazarlo borra el archivo anterior
      await api.put(`/api/ventas/${venta.id}/comprobantes/1`, { imagen: PNG })
      assert.equal(container.almacenArchivos.archivos.size, 1)

      // El listado no expone enlaces ni rutas internas
      const lista = (await api.get('/api/ventas')).body.find((v) => v.id === venta.id)
      assert.deepEqual(Object.keys(lista.comprobantes[0]).sort(), ['fecha', 'slot'])
    })

    test('Estados: solo pendiente, completada y anulada; completada solo se anula', async () => {
      // "pago parcial" y "en proceso" son de los pedidos, no de las ventas
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'en proceso' })).status, 409)
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'pago parcial' })).status, 409)
      const r = await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'completado' })
      assert.equal(r.status, 200)
      assert.deepEqual(r.body.historial.map((h) => h.estado), ['pendiente', 'completado'])
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'en proceso' })).status, 409)
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'cerrado' })).status, 409)
    })

    test('Anular: solo admin con su contraseña; devuelve el stock y queda final', async () => {
      const vendedor = await request(app).patch(`/api/ventas/${venta.id}/estado`)
        .set(sesion.vendedor).send({ estado: 'anulado', password: PASSWORD })
      assert.equal(vendedor.status, 403)
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'anulado' })).status, 400)
      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'anulado', password: 'mala-clave' })).status, 400)
      assert.equal(await stock(pan), 5)

      const r = await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'anulado', password: PASSWORD, motivo: 'Error de digitación' })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'anulado')
      assert.equal(r.body.historial.at(-1).motivo, 'Error de digitación')
      assert.equal(await stock(pan), 9)
      assert.equal(await stock(torta), 2)

      assert.equal((await api.patch(`/api/ventas/${venta.id}/estado`, { estado: 'anulado', password: PASSWORD })).status, 409)
      assert.equal((await api.put(`/api/ventas/${venta.id}/comprobantes/1`, { imagen: PNG })).status, 409)
    })

    test('Un cliente (rol cliente) no registra ventas → 403; venta inexistente → 404', async () => {
      const r = await request(app).post('/api/ventas').set(sesion.cliente)
        .send({ metodo: 'efectivo', items: [{ idProducto: pan.id, cantidad: 1 }] })
      assert.equal(r.status, 403)
      assert.equal((await api.get('/api/ventas/999999')).status, 404)
    })
  })
}

const stockEnMemoria = async (container, id, cantidad) => {
  container.productoRepository.productos.find((p) => p.id === id).stock = cantidad
}
pruebas('Ventas en memoria', () => ({ db: null }), stockEnMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
const stockEnBase = async (_container, id, cantidad) => {
  await db.consulta('UPDATE tb_producto SET stock_actual = $2 WHERE id_producto = $1', [id, cantidad])
}
pruebas('Ventas en PostgreSQL', () => ({ db: conDb() }), stockEnBase, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

// En la base de pruebas se borra lo creado: ventas (con detalle e historial), productos y clientes
test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  await db.consulta(
    `DELETE FROM tb_ventas WHERE id_venta IN (
       SELECT d.id_venta FROM tb_ventas_detalle d JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`,
    [patron]
  )
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_clientes WHERE nombre LIKE $1', [`% ${persona}`])
  await borrarCuentas(db, persona)
  await db.cerrar()
})
