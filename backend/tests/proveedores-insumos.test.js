// Proveedores e insumos por HTTP. Las mismas pruebas corren:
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

// Sufijo numérico: los NIT solo aceptan dígitos, puntos y guion
const sufijo = String(Date.now()).slice(-7)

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

const proveedorBase = (n) => ({
  nombre: `  Proveedor   prueba ${n} S.A.S. `,
  nit: `9${sufijo}${n}`,
  nombreContacto: 'Ana Prueba',
  telefono: '604 555 0199',
  email: `Compras${n}@Ejemplo.com`,
  direccion: 'Calle 10 # 43A-55',
})

function pruebas(nombre, obtenerDb, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let api
    let app
    const creados = { insumos: [], categorias: [], proveedores: [] }
    test.before(async () => ({ app, api } = await preparar(obtenerDb())))
    test.after(async () => {
      for (const id of creados.insumos) await api.delete(`/api/insumos/${id}`)
      for (const id of creados.categorias) await api.delete(`/api/categorias/${id}`)
      for (const id of creados.proveedores) await api.delete(`/api/proveedores/${id}`)
    })
    const crearEn = (recurso) => async (datos) => {
      const r = await api.post(`/api/${recurso}`, datos)
      if (r.status === 201) creados[recurso].push(r.body.id)
      return r
    }
    const crearProveedor = crearEn('proveedores')
    const crearInsumo = crearEn('insumos')
    const crearCategoria = crearEn('categorias')

    // ---------- Proveedores ----------
    test('Proveedores: sin token → 401', async () => {
      assert.equal((await request(app).get('/api/proveedores')).status, 401)
    })

    test('Proveedores: listar trae sus campos y el conteo de compras', async () => {
      const r = await api.get('/api/proveedores')
      assert.equal(r.status, 200)
      assert.ok(r.body.length > 0)
      const p = r.body[0]
      for (const campo of ['id', 'nombre', 'nit', 'nombreContacto', 'telefono', 'email', 'direccion', 'activo']) {
        assert.ok(campo in p, `falta ${campo}`)
      }
      assert.equal(typeof p.compras, 'number')
    })

    test('Proveedores: crear limpia espacios, pasa el correo a minúsculas y queda activo', async () => {
      const r = await crearProveedor(proveedorBase(1))
      assert.equal(r.status, 201)
      assert.equal(r.body.nombre, 'Proveedor prueba 1 S.A.S.')
      assert.equal(r.body.email, 'compras1@ejemplo.com')
      assert.equal(r.body.activo, true)
      assert.equal(r.body.compras, 0)
    })

    test('Proveedores: campos obligatorios y formatos → 400', async () => {
      assert.equal((await crearProveedor({ ...proveedorBase(2), direccion: '  ' })).status, 400)
      assert.equal((await crearProveedor({ ...proveedorBase(2), email: 'sin-arroba' })).status, 400)
      assert.equal((await crearProveedor({ ...proveedorBase(2), nit: '12a45' })).status, 400)
      assert.equal((await crearProveedor({ ...proveedorBase(2), telefono: '123' })).status, 400)
      const sinContacto = proveedorBase(2)
      delete sinContacto.nombreContacto
      assert.equal((await crearProveedor(sinContacto)).status, 400)
    })

    test('Proveedores: NIT repetido aunque cambie el formato → 409', async () => {
      const original = await crearProveedor(proveedorBase(3))
      const digitos = original.body.nit.replace(/\D/g, '')
      const conPuntos = `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`
      const r = await crearProveedor({ ...proveedorBase(4), nit: conPuntos })
      assert.equal(r.status, 409)
      assert.match(r.body.message, /ya está registrado/)
    })

    test('Proveedores: editar parcial, NIT de otro → 409, cambiar estado', async () => {
      const a = (await crearProveedor(proveedorBase(5))).body
      const b = (await crearProveedor(proveedorBase(6))).body

      const editado = await api.put(`/api/proveedores/${a.id}`, { telefono: '+57 310 234 5678' })
      assert.equal(editado.status, 200)
      assert.equal(editado.body.telefono, '+57 310 234 5678')
      assert.equal(editado.body.nombre, a.nombre)

      assert.equal((await api.put(`/api/proveedores/${a.id}`, { nit: b.nit })).status, 409)

      const estado = await api.patch(`/api/proveedores/${a.id}/estado`, { activo: false })
      assert.equal(estado.status, 200)
      assert.equal(estado.body.activo, false)
    })

    test('Proveedores: eliminar sin compras → 204; con compras → 409', async () => {
      const { body } = await crearProveedor(proveedorBase(7))
      assert.equal((await api.delete(`/api/proveedores/${body.id}`)).status, 204)
      assert.equal((await api.get(`/api/proveedores/${body.id}`)).status, 404)

      const conCompras = (await api.get('/api/proveedores')).body.find((p) => p.compras > 0)
      if (!conCompras) return // la base de pruebas puede no tener compras todavía
      const r = await api.delete(`/api/proveedores/${conCompras.id}`)
      assert.equal(r.status, 409)
      assert.match(r.body.message, /desactívalo/)
    })

    test('Proveedores: id que no existe → 404; id inválido → 400', async () => {
      assert.equal((await api.get('/api/proveedores/999999')).status, 404)
      assert.equal((await api.get('/api/proveedores/abc')).status, 400)
    })

    // ---------- Insumos ----------
    const catalogos = async () => {
      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      const unidad = (abrev) => unidades.body.find((u) => u.abreviatura === abrev).id
      return {
        deInsumo: categorias.body.find((c) => c.tipo === 'insumo' && c.activa),
        deProducto: categorias.body.find((c) => c.tipo === 'producto'),
        kg: unidad('kg'), L: unidad('L'), g: unidad('g'),
      }
    }

    test('Insumos: sin token → 401', async () => {
      assert.equal((await request(app).get('/api/insumos')).status, 401)
    })

    test('Insumos: listar trae categoría, unidad, stock calculado y lotes', async () => {
      const r = await api.get('/api/insumos')
      assert.equal(r.status, 200)
      assert.ok(r.body.length > 0)
      for (const i of r.body) {
        assert.equal(typeof i.categoria, 'string')
        assert.ok(['kg', 'L', 'und'].includes(i.unidad), `${i.nombre}: unidad ${i.unidad}`)
        assert.ok(Array.isArray(i.lotes))
        const esperado = i.lotes.filter((l) => !l.anulado).reduce((s, l) => s + l.cantidadDisponible, 0)
        assert.equal(i.stockActual, Math.round(esperado * 1000) / 1000)
      }
    })

    test('Insumos: crear con stock 0 y sin lotes', async () => {
      const { deInsumo, kg } = await catalogos()
      const r = await crearInsumo({ nombre: `  Insumo   prueba ${sufijo} `, idCategoria: deInsumo.id, idUnidadMedida: kg, stockMinimo: 2.5 })
      assert.equal(r.status, 201)
      assert.equal(r.body.nombre, `Insumo prueba ${sufijo}`)
      assert.equal(r.body.categoria, deInsumo.nombre)
      assert.equal(r.body.unidad, 'kg')
      assert.equal(r.body.stockMinimo, 2.5)
      assert.equal(r.body.stockActual, 0)
      assert.deepEqual(r.body.lotes, [])
      assert.equal(r.body.activo, true)
    })

    test('Insumos: nombre repetido (mayúsculas y espacios) → 409', async () => {
      const { deInsumo, kg } = await catalogos()
      await crearInsumo({ nombre: `Repetido ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg })
      const r = await crearInsumo({ nombre: ` REPETIDO   ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg })
      assert.equal(r.status, 409)
    })

    test('Insumos: categoría de productos, categoría inactiva o unidad g → 400', async () => {
      const { deInsumo, deProducto, kg, g } = await catalogos()
      const base = { nombre: `Mal ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg }
      assert.equal((await crearInsumo({ ...base, idCategoria: deProducto.id })).status, 400)
      assert.equal((await crearInsumo({ ...base, idUnidadMedida: g })).status, 400)
      assert.equal((await crearInsumo({ ...base, idCategoria: 999999 })).status, 400)
      assert.equal((await crearInsumo({ ...base, stockMinimo: -1 })).status, 400)

      const inactiva = await crearCategoria({ nombre: `Inactiva ${sufijo}`, tipo: 'insumo', activa: false })
      const r = await crearInsumo({ ...base, idCategoria: inactiva.body.id })
      assert.equal(r.status, 400)
      assert.match(r.body.message, /inactiva/)
    })

    test('Insumos: cambiar unidad sin compras ni recetas → ok; con recetas → 409', async () => {
      const { deInsumo, kg, L } = await catalogos()
      const { body } = await crearInsumo({ nombre: `Unidad ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg })
      const r = await api.put(`/api/insumos/${body.id}`, { idUnidadMedida: L })
      assert.equal(r.status, 200)
      assert.equal(r.body.unidad, 'L')

      const conRecetas = (await api.get('/api/insumos')).body.find((i) => i.recetas > 0)
      const otra = conRecetas.unidad === 'kg' ? L : kg
      const bloqueado = await api.put(`/api/insumos/${conRecetas.id}`, { idUnidadMedida: otra })
      assert.equal(bloqueado.status, 409)
      assert.match(bloqueado.body.message, /no se puede cambiar/)
    })

    test('Insumos: editar el stock mínimo y cambiar estado', async () => {
      const { deInsumo, kg } = await catalogos()
      const { body } = await crearInsumo({ nombre: `Editar ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg })
      const r = await api.put(`/api/insumos/${body.id}`, { stockMinimo: 12 })
      assert.equal(r.status, 200)
      assert.equal(r.body.stockMinimo, 12)
      const estado = await api.patch(`/api/insumos/${body.id}/estado`, { activo: false })
      assert.equal(estado.body.activo, false)
      // El stock no se edita a mano
      assert.equal((await api.put(`/api/insumos/${body.id}`, { stockActual: 99 })).status, 400)
    })

    test('Insumos: eliminar sin uso → 204; usado en recetas → 409', async () => {
      const { deInsumo, kg } = await catalogos()
      const { body } = await crearInsumo({ nombre: `Borrar ${sufijo}`, idCategoria: deInsumo.id, idUnidadMedida: kg })
      assert.equal((await api.delete(`/api/insumos/${body.id}`)).status, 204)
      assert.equal((await api.get(`/api/insumos/${body.id}`)).status, 404)

      const conRecetas = (await api.get('/api/insumos')).body.find((i) => i.recetas > 0)
      const r = await api.delete(`/api/insumos/${conRecetas.id}`)
      assert.equal(r.status, 409)
      assert.match(r.body.message, /desactívalo/)
    })

    test('Insumos: id que no existe → 404; id inválido → 400', async () => {
      assert.equal((await api.get('/api/insumos/999999')).status, 404)
      assert.equal((await api.get('/api/insumos/abc')).status, 400)
    })
  })
}

pruebas('Proveedores e insumos en memoria', () => null)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
pruebas('Proveedores e insumos en PostgreSQL', () => {
  db = crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })
test.after(() => db?.cerrar())
