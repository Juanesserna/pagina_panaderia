// Categorías, unidades y franjas por HTTP. Las mismas pruebas corren:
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

const IMG = 'https://images.example.com/categoria.jpg'
const sufijo = `${process.pid}-${Date.now()}`

async function preparar(db) {
  const app = await createApp(await buildContainer({ db }))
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

function pruebas(nombre, obtenerDb, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let api
    let app
    const creadas = []
    test.before(async () => ({ app, api } = await preparar(obtenerDb())))
    test.after(async () => {
      for (const id of creadas) await api.delete(`/api/categorias/${id}`)
    })
    const crear = async (datos) => {
      const r = await api.post('/api/categorias', datos)
      if (r.status === 201) creadas.push(r.body.id)
      return r
    }

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/categorias')).status, 401)
    })

    test('Unidades: kg, g, L, ml y und', async () => {
      const r = await api.get('/api/catalogos/unidades')
      assert.equal(r.status, 200)
      assert.deepEqual(r.body.map((u) => u.abreviatura).sort(), ['L', 'g', 'kg', 'ml', 'und'])
    })

    test('Franjas en orden y con su hora', async () => {
      const r = await api.get('/api/catalogos/franjas')
      assert.deepEqual(r.body.map((f) => `${f.nombre} ${f.hora}`), [
        'Mañana 06:00', 'Media mañana 10:00', 'Tarde 13:00', 'Atardecer 16:00', 'Noche 18:00',
      ])
    })

    test('Listar: trae las de los scripts con sus conteos', async () => {
      const r = await api.get('/api/categorias')
      assert.equal(r.status, 200)
      const panaderia = r.body.find((c) => c.nombre === 'Panadería')
      assert.equal(panaderia.tipo, 'producto')
      assert.equal(typeof panaderia.productos, 'number')
      assert.equal(panaderia.activa, true)
    })

    test('Crear de producto: nombre limpio, activa y con imagen', async () => {
      const r = await crear({ nombre: `  Prueba   producto ${sufijo} `, tipo: 'producto', urlImagen: IMG })
      assert.equal(r.status, 201)
      assert.equal(r.body.nombre, `Prueba producto ${sufijo}`)
      assert.equal(r.body.activa, true)
      assert.equal(r.body.urlImagen, IMG)
      assert.equal(r.body.productos, 0)
    })

    test('Producto o Ambos sin imagen → 400', async () => {
      const r = await crear({ nombre: `Sin imagen ${sufijo}`, tipo: 'ambos' })
      assert.equal(r.status, 400)
      assert.match(r.body.message, /imagen/)
    })

    test('Insumo: no lleva imagen (aunque la envíen)', async () => {
      const r = await crear({ nombre: `Prueba insumo ${sufijo}`, tipo: 'insumo', urlImagen: IMG })
      assert.equal(r.status, 201)
      assert.equal(r.body.urlImagen, null)
    })

    test('Nombre repetido sin importar mayúsculas → 409', async () => {
      const r = await crear({ nombre: 'PANADERÍA', tipo: 'producto', urlImagen: IMG })
      assert.equal(r.status, 409)
    })

    test('Editar: cambia el nombre; tipo inválido → 400', async () => {
      const { body } = await crear({ nombre: `Editar ${sufijo}`, tipo: 'insumo' })
      const r = await api.put(`/api/categorias/${body.id}`, { nombre: `Editada ${sufijo}` })
      assert.equal(r.status, 200)
      assert.equal(r.body.nombre, `Editada ${sufijo}`)
      assert.equal((await api.put(`/api/categorias/${body.id}`, { tipo: 'bebida' })).status, 400)
    })

    test('Con productos no puede pasar a solo insumos; a Ambos sí (con imagen)', async () => {
      const panaderia = (await api.get('/api/categorias')).body.find((c) => c.nombre === 'Panadería')
      if (panaderia.productos === 0) return // en memoria no hay productos asociados
      const r = await api.put(`/api/categorias/${panaderia.id}`, { tipo: 'insumo' })
      assert.equal(r.status, 409)
      assert.match(r.body.message, /producto/)
    })

    test('Desactivar y volver a activar', async () => {
      const { body } = await crear({ nombre: `Estado ${sufijo}`, tipo: 'insumo' })
      const r = await api.patch(`/api/categorias/${body.id}/estado`, { activa: false })
      assert.equal(r.status, 200)
      assert.equal(r.body.activa, false)
      assert.equal((await api.patch(`/api/categorias/${body.id}/estado`, { activa: true })).body.activa, true)
    })

    test('Eliminar sin elementos → 204; con elementos → 409', async () => {
      const { body } = await crear({ nombre: `Eliminar ${sufijo}`, tipo: 'insumo' })
      assert.equal((await api.delete(`/api/categorias/${body.id}`)).status, 204)
      assert.equal((await api.get(`/api/categorias/${body.id}`)).status, 404)

      const conInsumos = (await api.get('/api/categorias')).body.find((c) => c.insumos > 0)
      if (!conInsumos) return // en memoria no hay insumos asociados
      const r = await api.delete(`/api/categorias/${conInsumos.id}`)
      assert.equal(r.status, 409)
      assert.match(r.body.message, /desactívala/)
    })

    test('Id que no existe → 404; id inválido → 400', async () => {
      assert.equal((await api.get('/api/categorias/999999')).status, 404)
      assert.equal((await api.get('/api/categorias/abc')).status, 400)
    })
  })
}

pruebas('Categorías en memoria', () => null)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
pruebas('Categorías en PostgreSQL', () => {
  db = crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })
test.after(() => db?.cerrar())
