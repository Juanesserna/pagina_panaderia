// Pantallas de Clientes y Empleados por HTTP. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
// Clientes: Gerente y Vendedor listan, crean y editan. Empleados: solo el Gerente.
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { sufijoDePersona } from './nombres.js'
import { borrarCuentas, sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const persona = sufijoDePersona(sufijo)

const ROL = { admin: 'Gerente', vendedor: 'Vendedor', panadero: 'Panadero' }

function pruebas(nombre, overrides, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let como
    let cliente
    let empleado

    test.before(async () => {
      const container = await buildContainer(overrides())
      app = await createApp(container)
      const sesiones = {}
      for (const [clave, rol] of Object.entries(ROL)) sesiones[clave] = await sesionDe(app, container, rol, persona, sufijo)
      // como('admin').post(url, body)
      como = (rol) => {
        const auth = sesiones[rol]
        return {
          get: (url) => request(app).get(url).set(auth),
          post: (url, body) => request(app).post(url).set(auth).send(body),
          put: (url, body) => request(app).put(url).set(auth).send(body),
          patch: (url, body) => request(app).patch(url).set(auth).send(body),
        }
      }
    })

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/clientes/listado')).status, 401)
      assert.equal((await request(app).get('/api/empleados')).status, 401)
    })

    // ---- Clientes ----

    test('Clientes: el Vendedor crea; el nombre se normaliza y el listado no trae al genérico', async () => {
      const r = await como('vendedor').post('/api/clientes', { nombre: `  laura  DE la ${persona} `, tipoDocumento: 'CC', numeroDocumento: `8${sufijo}` })
      assert.equal(r.status, 201)
      cliente = r.body
      assert.equal(cliente.nombre, `Laura de la ${persona}`)
      assert.equal(cliente.idUsuario, null)

      const listado = await como('vendedor').get('/api/clientes/listado')
      assert.equal(listado.status, 200)
      assert.ok(listado.body.some((c) => c.id === cliente.id))
      assert.ok(listado.body.every((c) => !c.generico))
    })

    test('Clientes: validaciones con el campo que falla', async () => {
      const crear = (datos) => como('admin').post('/api/clientes', { nombre: `Pedro ${persona}`, tipoDocumento: 'CC', numeroDocumento: `6${sufijo}`, ...datos })
      const conDigitos = await crear({ nombre: 'Pedro 123' })
      assert.equal(conDigitos.status, 400)
      assert.equal(conDigitos.body.details.campo, 'nombre')
      assert.equal((await crear({ nombre: 'Aaaaa Bbbb' })).status, 400)
      assert.equal((await crear({ numeroDocumento: '12345678901' })).body.details.campo, 'numeroDocumento') // CC: máximo 10
      assert.equal((await crear({ numeroDocumento: '00000' })).status, 400)
      assert.equal((await crear({ tipoDocumento: 'NN' })).body.details.campo, 'tipoDocumento')
      assert.equal((await crear({ tipoDocumento: 'PAS', numeroDocumento: 'ab-12' })).status, 400)
      // Con NIT el nombre es una razón social: admite números y símbolos
      const empresa = await crear({ nombre: `Panes & Cía 2 ${persona}`, tipoDocumento: 'NIT', numeroDocumento: `9${sufijo}-1` })
      assert.equal(empresa.status, 201)
      assert.equal(empresa.body.nombre, `Panes & Cía 2 ${persona}`)
    })

    test('Clientes: editar nombre y documento; documento ajeno → 409', async () => {
      const r = await como('vendedor').put(`/api/clientes/${cliente.id}`, { nombre: `Laura Gómez ${persona}`, tipoDocumento: 'CE', numeroDocumento: `5${sufijo}` })
      assert.equal(r.status, 200)
      assert.equal(r.body.nombre, `Laura Gómez ${persona}`)
      assert.equal(r.body.tipoDocumento, 'CE')
      // Conservar su propio documento no choca consigo mismo
      assert.equal((await como('admin').put(`/api/clientes/${cliente.id}`, { nombre: `Laura Gómez ${persona}`, tipoDocumento: 'CE', numeroDocumento: `5${sufijo}` })).status, 200)

      const otro = (await como('admin').post('/api/clientes', { nombre: `Otro Cliente ${persona}`, tipoDocumento: 'CC', numeroDocumento: `4${sufijo}` })).body
      const choque = await como('admin').put(`/api/clientes/${otro.id}`, { nombre: otro.nombre, tipoDocumento: 'CE', numeroDocumento: `5${sufijo}` })
      assert.equal(choque.status, 409)
      assert.equal(choque.body.details.campo, 'numeroDocumento')
      assert.equal((await como('admin').put('/api/clientes/999999', { nombre: 'Nadie Aqui', tipoDocumento: 'CC', numeroDocumento: '12345' })).status, 404)
    })

    test('Clientes: el genérico no se edita (409) y el Panadero no gestiona clientes (403)', async () => {
      const generico = (await como('admin').get('/api/clientes?limite=1')).body[0]
      assert.equal(generico.generico, true)
      const r = await como('admin').put(`/api/clientes/${generico.id}`, { nombre: 'Cambio Nombre', tipoDocumento: 'CC', numeroDocumento: '12345' })
      assert.equal(r.status, 409)
      assert.equal((await como('panadero').get('/api/clientes/listado')).status, 403)
      assert.equal((await como('panadero').post('/api/clientes', { nombre: 'Ana Ruiz', tipoDocumento: 'CC', numeroDocumento: '12345' })).status, 403)
    })

    // ---- Empleados ----

    test('Empleados: solo el Gerente (Vendedor y Panadero → 403)', async () => {
      assert.equal((await como('vendedor').get('/api/empleados')).status, 403)
      assert.equal((await como('panadero').get('/api/empleados')).status, 403)
    })

    test('Empleados: crear activo, con celular y solo CC, CE o PPT', async () => {
      const datos = { nombre: `andrés  felipe ${persona}`, tipoDocumento: 'CC', numeroDocumento: `3${sufijo}`, telefono: '300 123 4567' }
      const r = await como('admin').post('/api/empleados', datos)
      assert.equal(r.status, 201)
      empleado = r.body
      assert.equal(empleado.nombre, `Andrés Felipe ${persona}`)
      assert.equal(empleado.telefono, '3001234567')
      assert.equal(empleado.activo, true)
      assert.equal(empleado.idUsuario, null)

      assert.equal((await como('admin').post('/api/empleados', datos)).status, 409)
      assert.equal((await como('admin').post('/api/empleados', { ...datos, numeroDocumento: `2${sufijo}`, telefono: '6011234567' })).body.details.campo, 'telefono')
      assert.equal((await como('admin').post('/api/empleados', { ...datos, tipoDocumento: 'TI', numeroDocumento: `2${sufijo}` })).body.details.campo, 'tipoDocumento')
      assert.equal((await como('admin').post('/api/empleados', { ...datos, tipoDocumento: 'PAS', numeroDocumento: 'AB12345' })).status, 400)

      const lista = await como('admin').get('/api/empleados')
      assert.ok(lista.body.some((e) => e.id === empleado.id))
    })

    test('Empleados: editar; otro empleado con su documento → 409', async () => {
      const r = await como('admin').put(`/api/empleados/${empleado.id}`, {
        nombre: `Andrés Ramírez ${persona}`, tipoDocumento: 'CC', numeroDocumento: `3${sufijo}`, telefono: '3109876543',
      })
      assert.equal(r.status, 200)
      assert.equal(r.body.telefono, '3109876543')

      const otro = (await como('admin').post('/api/empleados', {
        nombre: `Sofía Torres ${persona}`, tipoDocumento: 'PPT', numeroDocumento: `1${sufijo}`, telefono: '3201112233',
      })).body
      const choque = await como('admin').put(`/api/empleados/${otro.id}`, {
        nombre: otro.nombre, tipoDocumento: 'CC', numeroDocumento: `3${sufijo}`, telefono: otro.telefono,
      })
      assert.equal(choque.status, 409)
    })

    test('Empleados: retirar y volver a activar; repetir el mismo estado → 409', async () => {
      const retirar = await como('admin').patch(`/api/empleados/${empleado.id}/estado`, { activo: false })
      assert.equal(retirar.status, 200)
      assert.equal(retirar.body.activo, false)
      assert.equal((await como('admin').patch(`/api/empleados/${empleado.id}/estado`, { activo: false })).status, 409)
      const activar = await como('admin').patch(`/api/empleados/${empleado.id}/estado`, { activo: true })
      assert.equal(activar.body.activo, true)
      assert.equal((await como('admin').patch('/api/empleados/999999/estado', { activo: true })).status, 404)
      assert.equal((await como('admin').patch(`/api/empleados/${empleado.id}/estado`, { activo: 'no' })).status, 400)
    })
  })
}

pruebas('Clientes y Empleados en memoria', () => ({ db: null }))

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
pruebas('Clientes y Empleados en PostgreSQL', () => ({ db: conDb() }), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

// En la base de pruebas se borra lo creado
test.after(async () => {
  if (!db) return
  const patron = `% ${persona}`
  await db.consulta('DELETE FROM tb_clientes WHERE nombre LIKE $1', [patron])
  await borrarCuentas(db, persona)
  await db.consulta('DELETE FROM tb_empleados WHERE nombre LIKE $1', [patron])
  await db.cerrar()
})
