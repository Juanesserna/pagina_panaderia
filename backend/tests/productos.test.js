import './setupEnv.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'

const crearApp = async () => createApp(await buildContainer())

// Todo producto vendible necesita imagen
const IMG = 'https://placehold.co/600x400?text=Producto'

const firmarToken = (rol, extra = {}) =>
  jwt.sign({ nombre: 'Test', rol }, process.env.JWT_SECRET, {
    algorithm: 'HS256', subject: '1', issuer: 'al-horno', audience: 'al-horno-web', expiresIn: '5m', ...extra,
  })

const loginAdmin = async (app) =>
  request(app).post('/api/auth/login').send({
    email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD,
  })

test('GET /api/productos sin token → 401', async () => {
  const r = await request(await crearApp()).get('/api/productos')
  assert.equal(r.status, 401)
})

test('POST /api/productos con imagen válida → 201', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await request(app).post('/api/productos')
    .set('Authorization', `Bearer ${body.token}`)
    .send({
      nombre: 'Pan Integral',
      categoria: 'Panadería',
      precio: 4000,
      stock: 20,
      tiempoProduccion: 5,
      estado: 'ACTIVO',
      imagen: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800',
    })
  assert.equal(r.status, 201)
  assert.equal(r.body.nombre, 'Pan Integral')
})

test('POST /api/productos con imagen javascript: → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await request(app).post('/api/productos')
    .set('Authorization', `Bearer ${body.token}`)
    .send({
      nombre: 'Producto Malo',
      categoria: 'Panadería',
      precio: 1000,
      stock: 5,
      tiempoProduccion: 5,
      estado: 'ACTIVO',
      imagen: 'javascript:alert(1)',
    })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_ERROR')
})

test('PUT /api/productos/:id → 200', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const creado = await request(app).post('/api/productos')
    .set('Authorization', `Bearer ${body.token}`)
    .send({
      nombre: 'Para Actualizar',
      categoria: 'Panadería',
      precio: 3000,
      stock: 10,
      tiempoProduccion: 5,
      estado: 'ACTIVO',
      imagen: IMG,
    })
  const r = await request(app).put(`/api/productos/${creado.body.id}`)
    .set('Authorization', `Bearer ${body.token}`)
    .send({ nombre: 'Actualizado', precio: 3500 })
  assert.equal(r.status, 200)
  assert.equal(r.body.nombre, 'Actualizado')
  assert.equal(r.body.precio, 3500)
})

test('PATCH /api/productos/:id/estado → 200', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const creado = await request(app).post('/api/productos')
    .set('Authorization', `Bearer ${body.token}`)
    .send({
      nombre: 'Para Cambiar Estado',
      categoria: 'Panadería',
      precio: 2000,
      stock: 5,
      tiempoProduccion: 5,
      estado: 'ACTIVO',
      imagen: IMG,
    })
  const r = await request(app).patch(`/api/productos/${creado.body.id}/estado`)
    .set('Authorization', `Bearer ${body.token}`)
    .send({ estado: 'INACTIVO' })
  assert.equal(r.status, 200)
  assert.equal(r.body.estado, 'INACTIVO')
})

test('DELETE /api/productos/:id → 204', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const creado = await request(app).post('/api/productos')
    .set('Authorization', `Bearer ${body.token}`)
    .send({
      nombre: 'Para Eliminar',
      categoria: 'Panadería',
      precio: 1000,
      stock: 1,
      tiempoProduccion: 5,
      estado: 'ACTIVO',
      imagen: IMG,
    })
  const r = await request(app).delete(`/api/productos/${creado.body.id}`)
    .set('Authorization', `Bearer ${body.token}`)
  assert.equal(r.status, 204)
})

test('GET /api/productos/:id inexistente → 404', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await request(app).get('/api/productos/999999')
    .set('Authorization', `Bearer ${body.token}`)
  assert.equal(r.status, 404)
  assert.equal(r.body.code, 'NOT_FOUND')
})

test('GET /api/productos/:id existente → 200 con sus datos', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await request(app).get('/api/productos/1')
    .set('Authorization', `Bearer ${body.token}`)
  assert.equal(r.status, 200)
  assert.equal(r.body.id, 1)
  assert.equal(r.body.nombre, 'Pan Baguette')
})

const crearProd = (app, token, extra) =>
  request(app).post('/api/productos')
    .set('Authorization', `Bearer ${token}`)
    .send({ categoria: 'Panadería', stock: 10, tiempoProduccion: 5, imagen: IMG, ...extra })

const INSUMO = { origen: 'INSUMO', idComponente: 1, nombre: 'Harina', cantidad: 1000, unidad: 'g' }
const compProducto = (p, cantidad = 100) => ({ origen: 'PRODUCTO', idComponente: p.id, nombre: p.nombre, cantidad, unidad: 'g' })

test('La ficha técnica es por unidad: líneas en g, ml o und; en kg → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const malo = await crearProd(app, body.token, { nombre: 'Masa kg', tipo: 'INTERMEDIO', esVendible: false, receta: [{ ...INSUMO, cantidad: 1, unidad: 'kg' }] })
  assert.equal(malo.status, 400)
  const ok = await crearProd(app, body.token, { nombre: 'Masa g', tipo: 'INTERMEDIO', esVendible: false, receta: [INSUMO] })
  assert.equal(ok.status, 201)
  assert.equal(ok.body.receta[0].unidad, 'g')
})

test('Intermedio no vendible se crea sin precio ni código (solo id) → 201', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await crearProd(app, body.token, { nombre: 'Masa X', tipo: 'INTERMEDIO', esVendible: false })
  assert.equal(r.status, 201)
  assert.equal(r.body.esVendible, false)
  assert.equal(typeof r.body.id, 'number')
  assert.equal(r.body.codigo, undefined)
  // Aunque se envíe imagen, un no vendible la guarda en null
  assert.equal(r.body.imagen, null)
})

test('Un Intermedio que deja de ser vendible pierde la imagen', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const masa = await crearProd(app, body.token, { nombre: 'Masa venta', tipo: 'INTERMEDIO', esVendible: true, precio: 8000 })
  assert.equal(masa.body.imagen, IMG)
  const r = await request(app).put(`/api/productos/${masa.body.id}`)
    .set('Authorization', `Bearer ${body.token}`)
    .send({ esVendible: false, precio: 0 })
  assert.equal(r.status, 200)
  assert.equal(r.body.imagen, null)
})

test('Terminado no vendible → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await crearProd(app, body.token, { nombre: 'Pastel malo', tipo: 'TERMINADO', esVendible: false, precio: 1000 })
  assert.equal(r.status, 400)
})

test('Producto vendible sin precio → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await crearProd(app, body.token, { nombre: 'Sin precio', precio: 0 })
  assert.equal(r.status, 400)
})

test('Nombre duplicado (sin distinguir mayúsculas) → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  await crearProd(app, body.token, { nombre: 'Masa Dup', tipo: 'INTERMEDIO', esVendible: false })
  const r = await crearProd(app, body.token, { nombre: 'masa dup', tipo: 'INTERMEDIO', esVendible: false })
  assert.equal(r.status, 400)
})

test('El tipo no se puede modificar → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const masa = await crearProd(app, body.token, { nombre: 'Masa Tipo', tipo: 'INTERMEDIO', esVendible: false })
  const r = await request(app).put(`/api/productos/${masa.body.id}`)
    .set('Authorization', `Bearer ${body.token}`)
    .send({ tipo: 'TERMINADO' })
  assert.equal(r.status, 400)
})

test('Un Terminado no puede ser componente de otra receta → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const a = await crearProd(app, body.token, { nombre: 'Pastel A', precio: 5000 })
  const r = await crearProd(app, body.token, { nombre: 'Pastel B', precio: 5000, receta: [compProducto(a.body)] })
  assert.equal(r.status, 400)
})

test('Un Intermedio no puede contener otros productos en su receta → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const a = await crearProd(app, body.token, { nombre: 'Masa A', tipo: 'INTERMEDIO', esVendible: false, receta: [INSUMO] })
  const r = await crearProd(app, body.token, {
    nombre: 'Masa B', tipo: 'INTERMEDIO', esVendible: false, receta: [compProducto(a.body)],
  })
  assert.equal(r.status, 400)
})

test('Un Intermedio usado en una receta no se elimina ni se inactiva', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const auth = { Authorization: `Bearer ${body.token}` }
  const masa = await crearProd(app, body.token, { nombre: 'Masa Uso', tipo: 'INTERMEDIO', esVendible: false, receta: [INSUMO] })
  const pastel = await crearProd(app, body.token, { nombre: 'Pastel Uso', precio: 5000, receta: [compProducto(masa.body)] })
  assert.equal(pastel.status, 201)

  const del = await request(app).delete(`/api/productos/${masa.body.id}`).set(auth)
  assert.equal(del.status, 400)
  const inact = await request(app).patch(`/api/productos/${masa.body.id}/estado`).set(auth).send({ estado: 'INACTIVO' })
  assert.equal(inact.status, 400)

  await request(app).delete(`/api/productos/${pastel.body.id}`).set(auth)
  const inact2 = await request(app).patch(`/api/productos/${masa.body.id}/estado`).set(auth).send({ estado: 'INACTIVO' })
  assert.equal(inact2.status, 200)
})

test('Agotado se calcula por stock cero', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await crearProd(app, body.token, { nombre: 'Sin stock', precio: 1000, stock: 0 })
  assert.equal(r.status, 201)
  assert.equal(r.body.estado, 'AGOTADO')
  assert.equal(r.body.activo, true)
})

test('GET /api/productos filtra por tipo y por vendible', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const auth = { Authorization: `Bearer ${body.token}` }
  const inter = await request(app).get('/api/productos?tipo=INTERMEDIO').set(auth)
  assert.equal(inter.status, 200)
  assert.ok(inter.body.items.length >= 2)
  assert.ok(inter.body.items.every((p) => p.tipo === 'INTERMEDIO'))
  const noVend = await request(app).get('/api/productos?esVendible=false').set(auth)
  assert.equal(noVend.status, 200)
  assert.ok(noVend.body.items.length >= 1)
  assert.ok(noVend.body.items.every((p) => p.esVendible === false))
})

test('El estado AGOTADO no se acepta al crear ni al cambiar estado → 400', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const malo = await crearProd(app, body.token, { nombre: 'Estado malo', precio: 1000, estado: 'AGOTADO' })
  assert.equal(malo.status, 400)
  const ok = await crearProd(app, body.token, { nombre: 'Estado ok', precio: 1000 })
  const r = await request(app).patch(`/api/productos/${ok.body.id}/estado`)
    .set('Authorization', `Bearer ${body.token}`)
    .send({ estado: 'AGOTADO' })
  assert.equal(r.status, 400)
})

test('Producción: un producto que se fabrica exige su tiempo; uno que no, no lo guarda', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const sinTiempo = await crearProd(app, body.token, { nombre: 'Sin tiempo', precio: 1000, tiempoProduccion: undefined })
  assert.equal(sinTiempo.status, 400)
  const reventa = await crearProd(app, body.token, {
    nombre: 'Gaseosa', precio: 3000, requiereProduccion: false, tiempoProduccion: 10,
  })
  assert.equal(reventa.status, 201)
  assert.equal(reventa.body.requiereProduccion, false)
  assert.equal(reventa.body.tiempoProduccion, null)
})

test('Producción automática: exige franjas válidas y que el producto se fabrique', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const sinFranja = await crearProd(app, body.token, { nombre: 'Auto sin franja', precio: 1000, produccionAutomatica: true })
  assert.equal(sinFranja.status, 400)
  const franjaMala = await crearProd(app, body.token, {
    nombre: 'Auto franja mala', precio: 1000, produccionAutomatica: true, horariosProduccion: ['Madrugada'],
  })
  assert.equal(franjaMala.status, 400)
  const sinFabricar = await crearProd(app, body.token, {
    nombre: 'Auto reventa', precio: 1000, requiereProduccion: false, produccionAutomatica: true, horariosProduccion: ['Tarde'],
  })
  assert.equal(sinFabricar.status, 400)
  const ok = await crearProd(app, body.token, {
    nombre: 'Buñuelo de la tarde', precio: 1000, unidadMedida: 'und', produccionAutomatica: true, horariosProduccion: ['Mañana', 'Noche'],
  })
  assert.equal(ok.status, 201)
  assert.deepEqual(ok.body.horariosProduccion, ['Mañana', 'Noche'])
})

test('Unidad de medida: solo las de la base de datos', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const mala = await crearProd(app, body.token, { nombre: 'Unidad mala', precio: 1000, unidadMedida: 'lt' })
  assert.equal(mala.status, 400)
  const ok = await crearProd(app, body.token, { nombre: 'Jugo natural', precio: 1000, unidadMedida: 'L' })
  assert.equal(ok.status, 201)
  assert.equal(ok.body.unidadMedida, 'L')
})

test('PUT actualiza los datos de producción', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const auth = { Authorization: `Bearer ${body.token}` }
  const p = await crearProd(app, body.token, { nombre: 'Pan editable', precio: 1000 })
  const auto = await request(app).put(`/api/productos/${p.body.id}`).set(auth).send({
    unidadMedida: 'kg', tiempoProduccion: 12, produccionAutomatica: true, horariosProduccion: ['Tarde', 'Noche'],
  })
  assert.equal(auto.status, 200)
  assert.equal(auto.body.unidadMedida, 'kg')
  assert.equal(auto.body.tiempoProduccion, 12)
  assert.deepEqual(auto.body.horariosProduccion, ['Tarde', 'Noche'])
  const reventa = await request(app).put(`/api/productos/${p.body.id}`).set(auth).send({
    requiereProduccion: false, produccionAutomatica: false,
  })
  assert.equal(reventa.status, 200)
  assert.equal(reventa.body.tiempoProduccion, null)
  assert.deepEqual(reventa.body.horariosProduccion, [])
})

test('Vendible sin imagen → 400; no vendible sin imagen → 201', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const sinImagen = await crearProd(app, body.token, { nombre: 'Pan sin foto', precio: 1000, imagen: undefined })
  assert.equal(sinImagen.status, 400)
  const intermedio = await crearProd(app, body.token, { nombre: 'Masa sin foto', tipo: 'INTERMEDIO', esVendible: false, imagen: undefined })
  assert.equal(intermedio.status, 201)
})

test('Stock bajo se calcula con el stock mínimo y se puede filtrar', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const auth = { Authorization: `Bearer ${body.token}` }
  const bajo = await crearProd(app, body.token, { nombre: 'Pocas tortas', precio: 1000, stock: 3, stockMinimo: 5 })
  assert.equal(bajo.status, 201)
  assert.equal(bajo.body.estado, 'STOCK_BAJO')
  assert.equal(bajo.body.activo, true)
  const justo = await crearProd(app, body.token, { nombre: 'Justo el mínimo', precio: 1000, stock: 5, stockMinimo: 5 })
  assert.equal(justo.body.estado, 'STOCK_BAJO')
  const bien = await crearProd(app, body.token, { nombre: 'Suficiente', precio: 1000, stock: 6, stockMinimo: 5 })
  assert.equal(bien.body.estado, 'ACTIVO')
  const filtro = await request(app).get('/api/productos?estado=STOCK_BAJO&limite=50').set(auth)
  assert.equal(filtro.status, 200)
  assert.ok(filtro.body.items.some((p) => p.nombre === 'Pocas tortas'))
  assert.ok(filtro.body.items.every((p) => p.estado === 'STOCK_BAJO'))
})

test('La búsqueda encuentra un producto por su id', async () => {
  const app = await crearApp()
  const { body } = await loginAdmin(app)
  const r = await request(app).get('/api/productos?buscar=3').set({ Authorization: `Bearer ${body.token}` })
  assert.equal(r.status, 200)
  assert.ok(r.body.items.some((p) => p.id === 3))
})
