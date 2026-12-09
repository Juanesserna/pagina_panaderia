// Notificaciones reales (fase 5): eventos, revisión de inventario, quién ve qué y "leída" por usuario.
// Las mismas pruebas corren:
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
import { alertasDeInsumo, puedeVer } from '../src/domain/notificaciones/Notificacion.js'
import { sufijoDePersona } from './nombres.js'
import { borrarCuentas, sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const persona = sufijoDePersona(sufijo)
const IMG = 'https://placehold.co/600x400?text=Pan'
const CLAVE = 'Clave-Cliente-2026!'
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('Reglas: cada rol ve las de sus módulos; lotes por vencer y vencidos', () => {
  const panadero = { Producción: ['Buscar'], Notificaciones: ['Ver notificaciones'] }
  assert.equal(puedeVer(panadero, { idOrden: 1 }), true)
  assert.equal(puedeVer(panadero, { idInsumo: 1 }), false)
  assert.equal(puedeVer(panadero, { idVenta: 1 }), false)
  assert.equal(puedeVer({ Producción: ['Buscar'] }, { idOrden: 1 }), false) // sin "Ver notificaciones"

  const ahora = new Date('2026-12-09T15:00:00Z')
  const insumo = {
    id: 7, nombre: 'Harina', unidad: 'kg', activo: true, stockActual: 10, stockMinimo: 2,
    lotes: [
      { id: 1, codigoLote: 'L1', cantidadDisponible: 5, fechaVencimiento: '2026-12-11', anulado: false },
      { id: 2, codigoLote: 'L2', cantidadDisponible: 5, fechaVencimiento: '2026-12-08', anulado: false },
      { id: 3, codigoLote: 'L3', cantidadDisponible: 0, fechaVencimiento: '2026-12-01', anulado: false },
    ],
  }
  assert.deepEqual(alertasDeInsumo(insumo, ahora).map((a) => a.clave), ['lote-por-vencer-1', 'lote-vencido-2'])
  assert.deepEqual(alertasDeInsumo({ ...insumo, stockActual: 0, lotes: [] }, ahora), []) // nunca comprado: no avisa
})

function pruebas(nombre, overrides, ponerStock, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let admin
    let vendedor
    let panadero
    let cliente
    let pan
    let compra
    let container
    const como = (auth) => ({
      get: (url) => request(app).get(url).set(auth),
      post: (url, body) => request(app).post(url).set(auth).send(body),
      put: (url, body) => request(app).put(url).set(auth).send(body),
      patch: (url, body) => request(app).patch(url).set(auth).send(body),
    })
    const mias = async (quien, filtro = () => true) =>
      (await quien.get('/api/notificaciones')).body.filter((x) => (x.idVenta === compra?.id || x.idProducto === pan.id) && filtro(x))

    test.before(async () => {
      container = await buildContainer({ ...overrides(), almacenArchivos: new AlmacenArchivosMemoria(), limiteIntentos: 1000 })
      app = await createApp(container)
      const login = await request(app).post('/api/auth/login')
        .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
      admin = como({ Authorization: `Bearer ${login.body.token}` })
      vendedor = como(await sesionDe(app, container, 'Vendedor', persona, sufijo))
      panadero = como(await sesionDe(app, container, 'Panadero', persona, sufijo))
      const registro = await request(app).post('/api/auth/registro').send({
        nombre: `Nora Notifica ${persona}`, tipoDocumento: 'CC', numeroDocumento: `6${sufijo}1`,
        email: `notif.${sufijo}@test.local`, password: CLAVE,
      })
      assert.equal(registro.status, 201, registro.body.message)
      cliente = como({ Authorization: `Bearer ${registro.body.token}` })
      const catProducto = (await admin.get('/api/categorias')).body.find((c) => c.tipo === 'producto' && c.activa)
      pan = (await admin.post('/api/productos', {
        nombre: `Pan aviso ${sufijo}`, idCategoria: catProducto.id, precio: 2000, imagen: IMG, requiereProduccion: false, stockMinimo: 2,
      })).body
      assert.ok(pan.id)
      await ponerStock(container, pan.id, 5)
    })

    test('Sin permiso → 403; el cliente no ve notificaciones', async () => {
      assert.equal((await cliente.get('/api/notificaciones')).status, 403)
      assert.equal((await request(app).get('/api/notificaciones')).status, 401)
    })

    test('Compra en la página y comprobante: los ven Gerente y Vendedor, no el Panadero', async () => {
      const r = await cliente.post('/api/mis-pedidos', { items: [{ idProducto: pan.id, cantidad: 1 }] })
      assert.equal(r.status, 201, r.body.message)
      compra = r.body
      assert.equal((await cliente.put(`/api/mis-pedidos/${compra.id}/comprobante`, { imagen: PNG })).status, 200)

      const delAdmin = await mias(admin)
      assert.deepEqual(delAdmin.map((x) => x.tipo).sort(), ['COMPROBANTE_PAGO', 'NUEVA_VENTA'])
      assert.ok(delAdmin.every((x) => x.leida === false))
      assert.equal((await mias(vendedor)).length, 2)
      assert.equal((await mias(panadero)).length, 0)

      // Una venta presencial no avisa
      assert.equal((await vendedor.post('/api/ventas', { metodo: 'efectivo', items: [{ idProducto: pan.id, cantidad: 1 }] })).status, 201)
      assert.equal((await mias(admin)).length, 2)
    })

    test('Leída por usuario: lo que lee el Gerente sigue sin leer para el Vendedor', async () => {
      const [primera] = await mias(admin)
      const r = await admin.patch(`/api/notificaciones/${primera.id}`, { leida: true })
      assert.equal(r.status, 200)
      assert.equal((await mias(admin)).find((x) => x.id === primera.id).leida, true)
      assert.equal((await mias(vendedor)).find((x) => x.id === primera.id).leida, false)

      assert.equal((await admin.patch(`/api/notificaciones/${primera.id}`, { leida: false })).status, 200)
      assert.equal((await mias(admin)).find((x) => x.id === primera.id).leida, false)

      // El Panadero no puede marcar una que no ve
      assert.equal((await panadero.patch(`/api/notificaciones/${primera.id}`, { leida: true })).status, 404)

      const todas = await vendedor.post('/api/notificaciones/leer-todas')
      assert.ok(todas.body.marcadas >= 2)
      assert.ok((await mias(vendedor)).every((x) => x.leida))
      assert.ok((await mias(admin)).every((x) => !x.leida))
    })

    test('Inventario: stock bajo y agotado avisan una vez mientras sigan; si se corrige y vuelve, avisan de nuevo', async () => {
      const deStock = (x) => ['STOCK_BAJO', 'AGOTADO'].includes(x.tipo)
      await ponerStock(container, pan.id, 1) // mínimo 2
      await admin.post('/api/notificaciones/revisar')
      await admin.post('/api/notificaciones/revisar')
      assert.deepEqual((await mias(admin, deStock)).map((x) => x.tipo), ['STOCK_BAJO'])
      assert.equal((await mias(panadero, deStock)).length, 0) // el Panadero no tiene Productos

      await ponerStock(container, pan.id, 0)
      await admin.post('/api/notificaciones/revisar')
      assert.deepEqual((await mias(admin, deStock)).map((x) => x.tipo), ['AGOTADO', 'STOCK_BAJO'])

      await ponerStock(container, pan.id, 9)
      await admin.post('/api/notificaciones/revisar')
      await ponerStock(container, pan.id, 1)
      await admin.post('/api/notificaciones/revisar')
      assert.deepEqual((await mias(admin, deStock)).map((x) => x.tipo), ['STOCK_BAJO', 'AGOTADO', 'STOCK_BAJO'])
    })
  })
}

const stockEnMemoria = async (container, id, cantidad) => {
  container.productoRepository.productos.find((p) => p.id === id).stock = cantidad
}
pruebas('Notificaciones en memoria', () => ({ db: null }), stockEnMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => (db ??= crearDb(crearPool(leerConfig({ ...process.env, DATABASE_URL: URL_PRUEBAS, DATABASE_SSL: 'off', NODE_ENV: 'test' }))))
const stockEnBase = async (_container, id, cantidad) => {
  await db.consulta('UPDATE tb_producto SET stock_actual = $2 WHERE id_producto = $1', [id, cantidad])
}
pruebas('Notificaciones en PostgreSQL', () => ({ db: conDb() }), stockEnBase, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  await db.consulta(
    `DELETE FROM tb_ventas WHERE id_venta IN (
       SELECT d.id_venta FROM tb_ventas_detalle d JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`,
    [patron]
  )
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [patron]) // borra sus notificaciones (cascade)
  const { rows } = await db.consulta('SELECT id_usuario FROM tb_usuarios WHERE email LIKE $1', [`notif.${sufijo}@test.local`])
  await db.consulta('DELETE FROM tb_clientes WHERE nombre LIKE $1', [`% ${persona}`])
  if (rows.length) await db.consulta('DELETE FROM tb_usuarios WHERE id_usuario = ANY($1::int[])', [rows.map((f) => f.id_usuario)])
  await borrarCuentas(db, persona)
  await db.cerrar()
})
