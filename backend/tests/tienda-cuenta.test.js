// Tienda con cuenta de cliente (fase 4.9c): registro, compra en la página, Mis pedidos, quién registra
// cada venta y el encargado de producción. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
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
const CLAVE = 'Clave-Cliente-2026!'
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const emailCliente = (n) => `tienda${n}.${sufijo}@test.local`

function pruebas(nombre, overrides, ponerStock, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let admin
    let sesion
    let pan
    let clienteA
    let clienteB
    let compra
    const n = (texto) => `${texto} ${sufijo}`
    const como = (auth) => ({
      get: (url) => request(app).get(url).set(auth),
      post: (url, body) => request(app).post(url).set(auth).send(body),
      put: (url, body) => request(app).put(url).set(auth).send(body),
      patch: (url, body) => request(app).patch(url).set(auth).send(body),
    })
    const registro = (datos) => request(app).post('/api/auth/registro').send({
      nombre: `Cliente ${persona}`, tipoDocumento: 'CC', numeroDocumento: `8${sufijo}1`,
      email: emailCliente(1), password: CLAVE, ...datos,
    })
    const stock = async (p) => (await admin.get(`/api/productos/${p.id}`)).body.stock

    test.before(async () => {
      const container = await buildContainer({ ...overrides(), almacenArchivos: new AlmacenArchivosMemoria(), limiteIntentos: 1000 })
      app = await createApp(container)
      const login = await request(app).post('/api/auth/login')
        .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
      admin = como({ Authorization: `Bearer ${login.body.token}` })
      sesion = {
        vendedor: como(await sesionDe(app, container, 'Vendedor', persona, sufijo)),
        panadero: await sesionDe(app, container, 'Panadero', persona, sufijo),
      }
      const catProducto = (await admin.get('/api/categorias')).body.find((c) => c.tipo === 'producto' && c.activa)
      pan = (await admin.post('/api/productos', {
        nombre: n('Pan tienda'), idCategoria: catProducto.id, precio: 2000, imagen: IMG, requiereProduccion: false,
      })).body
      assert.ok(pan.id)
      await ponerStock(container, pan.id, 5)
    })

    // ---- Registro ----

    test('Registro: datos inválidos → 400 (documento genérico, correo, contraseña débil)', async () => {
      assert.equal((await registro({ tipoDocumento: 'NN' })).status, 400)
      assert.equal((await registro({ email: 'no-es-correo' })).status, 400)
      assert.equal((await registro({ password: '123' })).status, 400)
      assert.equal((await registro({ extra: 1 })).status, 400)
    })

    test('Registro: cuenta activa con rol Cliente y sesión de una vez', async () => {
      const r = await registro({ nombre: `  ana   GÓMEZ ${persona} ` })
      assert.equal(r.status, 201, r.body.message)
      assert.ok(r.body.token)
      assert.equal(r.body.usuario.rol, 'Cliente')
      assert.equal(r.body.usuario.tipoPerfil, 'Cliente')
      assert.equal(r.body.usuario.nombre, `Ana Gómez ${persona}`)
      clienteA = { auth: { Authorization: `Bearer ${r.body.token}` }, idCliente: r.body.usuario.idPerfil }
      assert.ok(clienteA.idCliente)
      // Y puede volver a entrar con su contraseña
      const login = await request(app).post('/api/auth/login').send({ email: emailCliente(1), password: CLAVE })
      assert.equal(login.status, 200)
    })

    test('Registro: correo o documento con cuenta → 409', async () => {
      const correo = await registro({ numeroDocumento: `8${sufijo}9` })
      assert.equal(correo.status, 409)
      assert.equal(correo.body.details?.campo, 'email')
      const documento = await registro({ email: emailCliente(9) })
      assert.equal(documento.status, 409)
      assert.equal(documento.body.details?.campo, 'numeroDocumento')
    })

    test('Registro: un cliente que ya registró un vendedor queda vinculado a su cuenta', async () => {
      const previo = await sesion.vendedor.post('/api/clientes', {
        nombre: `Beto Ruiz ${persona}`, tipoDocumento: 'CE', numeroDocumento: `8${sufijo}2`,
      })
      assert.equal(previo.status, 201, previo.body.message)
      const r = await registro({ nombre: `Beto Ruiz ${persona}`, tipoDocumento: 'CE', numeroDocumento: `8${sufijo}2`, email: emailCliente(2) })
      assert.equal(r.status, 201, r.body.message)
      assert.equal(r.body.usuario.idPerfil, previo.body.id)
      clienteB = { auth: { Authorization: `Bearer ${r.body.token}` }, idCliente: previo.body.id }
    })

    // ---- Compra y Mis pedidos ----

    test('Compra: venta de la página, transferencia, precio del servidor y descuenta stock', async () => {
      const r = await como(clienteA.auth).post('/api/mis-pedidos', { items: [{ idProducto: pan.id, cantidad: 2 }] })
      assert.equal(r.status, 201, r.body.message)
      compra = r.body
      assert.equal(compra.canal, 'pagina')
      assert.equal(compra.metodo, 'transferencia')
      assert.equal(compra.pagoUnico, true)
      assert.equal(compra.estado, 'pendiente')
      assert.equal(compra.total, 4000)
      assert.equal(compra.cliente.id, clienteA.idCliente)
      assert.equal(compra.empleado, null)
      assert.equal(await stock(pan), 3)
    })

    test('Compra: si no alcanza el stock → 409 con lo disponible y nada cambia', async () => {
      const r = await como(clienteA.auth).post('/api/mis-pedidos', { items: [{ idProducto: pan.id, cantidad: 9 }] })
      assert.equal(r.status, 409)
      assert.equal(r.body.details[0].disponible, 3)
      assert.equal(await stock(pan), 3)
    })

    test('Mis pedidos: cada cliente ve solo lo suyo', async () => {
      const mios = (await como(clienteA.auth).get('/api/mis-pedidos')).body
      assert.deepEqual(mios.map((v) => v.id), [compra.id])
      assert.equal((await como(clienteA.auth).get(`/api/mis-pedidos/${compra.id}`)).status, 200)
      assert.deepEqual((await como(clienteB.auth).get('/api/mis-pedidos')).body, [])
      assert.equal((await como(clienteB.auth).get(`/api/mis-pedidos/${compra.id}`)).status, 404)
      assert.equal((await como(clienteB.auth).put(`/api/mis-pedidos/${compra.id}/comprobante`, { imagen: PNG })).status, 404)
    })

    test('Mis pedidos: el cliente sube su comprobante y la panadería lo ve en Ventas', async () => {
      const r = await como(clienteA.auth).put(`/api/mis-pedidos/${compra.id}/comprobante`, { imagen: PNG })
      assert.equal(r.status, 200, r.body.message)
      const enVentas = await admin.get(`/api/ventas/${compra.id}`)
      assert.equal(enVentas.status, 200)
      assert.ok(enVentas.body.comprobantes.some((c) => c.slot === 1 && c.url))
    })

    test('Mis pedidos: anulada la compra vuelve el stock y ya no se sube comprobante', async () => {
      const r = await admin.patch(`/api/ventas/${compra.id}/estado`, { estado: 'anulado', password: process.env.SEED_ADMIN_PASSWORD })
      assert.equal(r.status, 200, r.body.message)
      assert.equal(await stock(pan), 5)
      assert.equal((await como(clienteA.auth).put(`/api/mis-pedidos/${compra.id}/comprobante`, { imagen: PNG })).status, 409)
    })

    test('La tienda es solo para clientes: un empleado no compra → 403; sin sesión → 401', async () => {
      assert.equal((await sesion.vendedor.post('/api/mis-pedidos', { items: [{ idProducto: pan.id, cantidad: 1 }] })).status, 403)
      assert.equal((await request(app).get('/api/mis-pedidos')).status, 401)
    })

    // ---- Quién registra ----

    test('Venta presencial: queda el empleado de la sesión', async () => {
      const r = await sesion.vendedor.post('/api/ventas', { metodo: 'efectivo', items: [{ idProducto: pan.id, cantidad: 1 }] })
      assert.equal(r.status, 201, r.body.message)
      assert.equal(r.body.empleado?.nombre, `Vendedor ${persona}`)
      assert.equal((await admin.get(`/api/ventas/${r.body.id}`)).body.empleado?.nombre, `Vendedor ${persona}`)
    })

    // ---- Encargado de producción ----

    test('Encargados: solo panaderos con cuenta activa; uno que no lo es → 400', async () => {
      const lista = (await admin.get('/api/produccion/encargados')).body
      assert.ok(lista.some((e) => e.nombre === `Panadero ${persona}`))
      assert.ok(!lista.some((e) => e.nombre === `Vendedor ${persona}`))
      const r = await admin.post('/api/produccion/ordenes', { items: [{ idProducto: pan.id, cantidad: 1 }], idEncargado: 999999 })
      assert.equal(r.status, 400)
      assert.equal(r.body.details?.campo, 'idEncargado')
      assert.equal((await sesion.vendedor.get('/api/produccion/encargados')).status, 403)
    })
  })
}

const stockEnMemoria = async (container, id, cantidad) => {
  container.productoRepository.productos.find((p) => p.id === id).stock = cantidad
}
pruebas('Tienda con cuenta en memoria', () => ({ db: null }), stockEnMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => (db ??= crearDb(crearPool(leerConfig({ ...process.env, DATABASE_URL: URL_PRUEBAS, DATABASE_SSL: 'off', NODE_ENV: 'test' }))))
const stockEnBase = async (_container, id, cantidad) => {
  await db.consulta('UPDATE tb_producto SET stock_actual = $2 WHERE id_producto = $1', [id, cantidad])
}
pruebas('Tienda con cuenta en PostgreSQL', () => ({ db: conDb() }), stockEnBase, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

test.after(async () => {
  if (!db) return
  await db.consulta(
    `DELETE FROM tb_ventas WHERE id_venta IN (
       SELECT d.id_venta FROM tb_ventas_detalle d JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`,
    [`% ${sufijo}`]
  )
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [`% ${sufijo}`])
  const { rows } = await db.consulta('SELECT id_usuario FROM tb_usuarios WHERE email LIKE $1', [`tienda%.${sufijo}@test.local`])
  await db.consulta('DELETE FROM tb_clientes WHERE nombre LIKE $1', [`% ${persona}`])
  if (rows.length) {
    const ids = rows.map((f) => f.id_usuario)
    await db.consulta('DELETE FROM tb_tokens_autenticacion WHERE id_usuario = ANY($1::int[])', [ids])
    await db.consulta('DELETE FROM tb_usuarios WHERE id_usuario = ANY($1::int[])', [ids])
  }
  await borrarCuentas(db, persona)
  await db.cerrar()
})
