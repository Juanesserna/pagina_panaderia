// Dashboard (fase 5): KPIs, serie diaria, pedidos recientes y más vendidos calculados en el backend.
import './setupEnv.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { hoyColombia } from '../src/domain/compras/Compra.js'
import { sufijoDePersona } from './nombres.js'
import { sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const IMG = 'https://placehold.co/600x400?text=Pan'

test('Dashboard en memoria', async (t) => {
  const container = await buildContainer({ db: null, limiteIntentos: 1000 })
  const app = await createApp(container)
  const login = await request(app).post('/api/auth/login')
    .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
  const auth = { Authorization: `Bearer ${login.body.token}` }
  const get = (url) => request(app).get(url).set(auth)
  const post = (url, body) => request(app).post(url).set(auth).send(body)
  const hoy = hoyColombia()

  const base = (await get(`/api/dashboard?desde=${hoy}&hasta=${hoy}`)).body
  const cat = (await get('/api/categorias')).body.find((c) => c.tipo === 'producto' && c.activa)
  const pan = (await post('/api/productos', { nombre: `Pan tablero ${sufijo}`, idCategoria: cat.id, precio: 1500, imagen: IMG, requiereProduccion: false })).body
  container.productoRepository.productos.find((p) => p.id === pan.id).stock = 50

  await t.test('Cuenta solo las completadas; las anuladas van aparte', async () => {
    const venta = (items) => post('/api/ventas', { metodo: 'efectivo', items })
    const a = await venta([{ idProducto: pan.id, cantidad: 4 }])
    assert.equal(a.status, 201, a.body.message)
    assert.equal((await request(app).patch(`/api/ventas/${a.body.id}/estado`).set(auth).send({ estado: 'completado' })).status, 200)
    const b = await venta([{ idProducto: pan.id, cantidad: 1 }])
    const anular = await request(app).patch(`/api/ventas/${b.body.id}/estado`).set(auth).send({ estado: 'anulado', password: process.env.SEED_ADMIN_PASSWORD })
    assert.equal(anular.status, 200, anular.body.message)

    const d = (await get(`/api/dashboard?desde=${hoy}&hasta=${hoy}`)).body
    assert.equal(d.kpis.ventas - base.kpis.ventas, 6000)
    assert.equal(d.kpis.anulados - base.kpis.anulados, 1)
    assert.equal(d.serie.length, 1)
    assert.equal(d.serie[0].ventas, d.kpis.ventas)
    const top = d.masVendidos.find((p) => p.idProducto === pan.id)
    assert.deepEqual({ unidades: top.unidades, ingresos: top.ingresos, tendencia: top.tendencia }, { unidades: 4, ingresos: 6000, tendencia: null })
  })

  await t.test('Rango por defecto de 7 días, fechas inválidas → 400', async () => {
    const d = (await get('/api/dashboard')).body
    assert.equal(d.serie.length, 7)
    assert.equal(d.hasta, hoy)
    assert.equal((await get('/api/dashboard?desde=2026-12-10&hasta=2026-12-01')).status, 400)
    assert.equal((await get('/api/dashboard?desde=ayer')).status, 400)
  })

  await t.test('Sin permiso de Dashboard → 403', async () => {
    const vendedor = await sesionDe(app, container, 'Vendedor', sufijoDePersona(sufijo), sufijo)
    assert.equal((await request(app).get('/api/dashboard').set(vendedor)).status, 403)
  })
})
