// Órdenes automáticas por franja. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
// El reloj se controla desde la prueba. Las franjas son las de tb_horario (Mañana 06:00 ... Noche 18:00),
// en hora de Colombia. Se usa un día de 2090 para no chocar con órdenes reales de la base de pruebas.
// Escenario: una compra deja 1 kg de harina.
//   Pan auto   (Mañana)         10 und × 50 g  = 0,5 kg · 2 min por unidad
//   Torta auto (Mañana y Tarde)  2 und × 400 g = 0,8 kg
//   Inactivo   (Mañana) y Noche auto (solo Noche): no entran en la orden de la mañana
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { hoyColombia } from '../src/domain/compras/Compra.js'
import { franjaEnCurso } from '../src/domain/produccion/Orden.js'
import { iniciarProgramadorProduccion } from '../src/main/programadorProduccion.js'

const sufijo = String(Date.now()).slice(-7)
const IMG = 'https://placehold.co/600x400?text=Pan'
const DIA = `2090-03-${String(1 + (Number(sufijo) % 28)).padStart(2, '0')}`
const enColombia = (hora, dia = DIA) => new Date(`${dia}T${hora}:00-05:00`)

test('franjaEnCurso: la última franja que ya empezó hoy, en hora de Colombia', () => {
  const franjas = [
    { id: 3, nombre: 'Tarde', hora: '13:00' },
    { id: 1, nombre: 'Mañana', hora: '06:00' },
  ]
  assert.equal(franjaEnCurso(franjas, enColombia('05:59')), null)
  const manana = franjaEnCurso(franjas, enColombia('12:59'))
  assert.equal(manana.franja.nombre, 'Mañana')
  assert.equal(manana.fecha, DIA)
  assert.equal(manana.inicio.toISOString(), enColombia('06:00').toISOString())
  // 23:30 en Colombia ya es el día siguiente en UTC: la fecha de la franja sigue siendo la de Colombia
  assert.equal(franjaEnCurso(franjas, enColombia('23:30')).fecha, DIA)
})

function pruebas(nombre, overrides, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let ahora = enColombia('05:30')
    let produccion
    let api
    let harina
    let panAuto
    let tortaAuto
    let inactivo
    let nocheAuto
    const n = (texto) => `${texto} ${sufijo}`
    const stock = async () => (await api.get(`/api/insumos/${harina.id}`)).body.stockActual
    const ordenesDelDia = async () => (await api.get('/api/produccion/ordenes')).body.filter((o) => o.fechaFranja === DIA)

    test.before(async () => {
      const container = await buildContainer({ ...overrides(), reloj: () => ahora })
      produccion = container.produccion
      const app = await createApp(container)
      const login = await request(app).post('/api/auth/login')
        .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
      const auth = { Authorization: `Bearer ${login.body.token}` }
      api = {
        get: (url) => request(app).get(url).set(auth),
        post: (url, body) => request(app).post(url).set(auth).send(body),
        delete: (url, body) => request(app).delete(url).set(auth).send(body),
      }

      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      const catInsumo = categorias.body.find((c) => c.tipo === 'insumo' && c.activa)
      const catProducto = categorias.body.find((c) => c.tipo === 'producto' && c.activa)
      const kg = unidades.body.find((u) => u.abreviatura === 'kg').id
      harina = (await api.post('/api/insumos', { nombre: n('Harina auto'), idCategoria: catInsumo.id, idUnidadMedida: kg })).body

      const proveedor = (await api.post('/api/proveedores', {
        nombre: n('Proveedor auto'), nit: `8${sufijo}2`, nombreContacto: 'Ana Prueba',
        telefono: '604 555 0198', email: `auto${sufijo}@ejemplo.com`, direccion: 'Calle 11 # 43A-55',
      })).body
      await api.post('/api/compras', {
        idProveedor: proveedor.id, numeroFactura: `A-${sufijo}`, fechaFactura: hoyColombia(), horaFactura: '08:00',
        descuento: 0, ivaTotal: 0, notas: null,
        detalle: [{ idInsumo: harina.id, cantidad: 1, valorUnitario: 2000, descuento: 0, fechaVencimiento: '2099-12-31' }],
      })

      const producto = async (nombreProducto, gramos, horarios, extra = {}) => (await api.post('/api/productos', {
        nombre: n(nombreProducto), idCategoria: catProducto.id, precio: 1000, imagen: IMG, tiempoProduccion: 2,
        produccionAutomatica: true, horariosProduccion: horarios,
        receta: [{ origen: 'INSUMO', idComponente: harina.id, cantidad: gramos, unidad: 'g' }],
        ...extra,
      })).body
      panAuto = await producto('Pan auto', 50, ['Mañana'], { cantMinimaProduccion: 10 })
      tortaAuto = await producto('Torta auto', 400, ['Mañana', 'Tarde'], { cantMinimaProduccion: 2 })
      inactivo = await producto('Inactivo auto', 10, ['Mañana'], { estado: 'INACTIVO' })
      nocheAuto = await producto('Noche auto', 10, ['Noche'])
      assert.ok(panAuto.id && tortaAuto.id && inactivo.id && nocheAuto.id)
    })

    let orden

    test('Antes de la primera franja no se genera nada', async () => {
      assert.equal(await produccion.franjaActual(), null)
      const r = await produccion.generarAutomatica()
      assert.equal(r.orden, null)
      assert.equal((await ordenesDelDia()).length, 0)
    })

    test('Al iniciar la franja: una orden con los productos que alcanzan; los demás se omiten', async () => {
      ahora = enColombia('06:05')
      assert.deepEqual(await produccion.franjaActual(), { franja: 'Mañana', fecha: DIA })
      const r = await produccion.generarAutomatica()
      orden = r.orden
      assert.ok(orden)
      assert.equal(orden.automatica, true)
      assert.equal(orden.franja, 'Mañana')
      assert.equal(orden.fechaFranja, DIA)
      assert.equal(orden.idEmpleado, null)
      assert.equal(orden.estado, 'pendiente')
      assert.equal(orden.fechaSolicitud, enColombia('06:05').toISOString()) // cuando se generó, no al inicio de la franja

      const mios = orden.items.filter((i) => i.nombre.endsWith(sufijo))
      assert.deepEqual(mios.map((i) => [i.nombre, i.cantidadSolicitada]), [[n('Pan auto'), 10]])
      // La torta no alcanzó (0,8 kg y quedaban 0,5); los productos de otros tests/seed pueden aparecer también
      const torta = r.omitidos.find((o) => o.idProducto === tortaAuto.id)
      assert.match(torta.motivo, /No alcanzan los insumos/)
      assert.ok(!orden.items.some((i) => [inactivo.id, nocheAuto.id].includes(i.idProducto)))
      // Fecha prevista desde el inicio de la franja: 10 × 2 min (+ lo de otros productos de la base, si hay)
      assert.ok(new Date(orden.fechaPrevista) - new Date(orden.fechaSolicitud) >= 20 * 60_000)
      assert.equal(await stock(), 0.5)
    })

    test('La misma franja no se genera dos veces', async () => {
      ahora = enColombia('09:00')
      const r = await produccion.generarAutomatica()
      assert.equal(r.orden, null)
      assert.match(r.motivo, /ya tiene su orden/)
      assert.equal((await ordenesDelDia()).length, 1)
      assert.equal(await stock(), 0.5)
    })

    test('Si no alcanza para ningún producto de la franja, no se crea la orden', async () => {
      ahora = enColombia('13:10')
      const r = await produccion.generarAutomatica()
      assert.equal(r.orden, null)
      assert.match(r.motivo, /No alcanzan los insumos para ningún producto/)
      assert.ok(r.omitidos.some((o) => o.idProducto === tortaAuto.id))
      assert.equal((await ordenesDelDia()).length, 1)
      assert.equal(await stock(), 0.5)
    })

    test('Una automática no se elimina, pero se cancela y devuelve los insumos', async () => {
      const eliminar = await api.delete(`/api/produccion/ordenes/${orden.id}`, { password: process.env.SEED_ADMIN_PASSWORD })
      assert.equal(eliminar.status, 409)
      const r = await api.post(`/api/produccion/ordenes/${orden.id}/cancelar`, { password: process.env.SEED_ADMIN_PASSWORD })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'cancelado')
      assert.equal(await stock(), 1)
    })

    test('Las órdenes manuales no llevan franja', async () => {
      const r = await api.post('/api/produccion/ordenes', { items: [{ idProducto: panAuto.id, cantidad: 1 }] })
      assert.equal(r.status, 201)
      assert.equal(r.body.automatica, false)
      assert.equal(r.body.franja, null)
      assert.equal(r.body.fechaFranja, null)
    })
  })
}

pruebas('Órdenes automáticas en memoria', () => ({ db: null }))

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
pruebas('Órdenes automáticas en PostgreSQL', () => ({ db: conDb() }), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  await db.consulta(
    `DELETE FROM tb_ordenes_prod WHERE fecha_franja = $2 OR id_orden IN (
       SELECT d.id_orden FROM tb_ordenes_detalle d JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`,
    [patron, DIA]
  )
  await db.consulta(`DELETE FROM tb_detalle_fichas WHERE id_producto IN (SELECT id_producto FROM tb_producto WHERE nombre LIKE $1)`, [patron])
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_compras WHERE numero_factura = $1', [`A-${sufijo}`])
  await db.consulta('DELETE FROM tb_insumo WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_proveedor WHERE nombre_empresa LIKE $1', [patron])
  await db.cerrar()
})

// ---- Programador (sin base: casos de uso simulados) ----------------------------------------
describe('Programador de producción automática', () => {
  const sinLog = { info: () => {}, warn: () => {}, error: () => {} }

  test('Intenta cada franja una sola vez, aunque no se haya creado la orden', async () => {
    let llamadas = 0
    const produccion = {
      franjaActual: async () => ({ franja: 'Mañana', fecha: DIA }),
      generarAutomatica: async () => {
        llamadas++
        return { orden: null, motivo: 'No alcanzan', omitidos: [] }
      },
    }
    const p = iniciarProgramadorProduccion({ produccion, intervaloMs: 1_000_000, log: sinLog })
    await new Promise((r) => setImmediate(r)) // deja terminar la revisión inicial
    await p.revisar()
    await p.revisar()
    p.detener()
    assert.equal(llamadas, 1)
  })

  test('Si falla (ej: sin conexión), lo reintenta en la siguiente revisión', async () => {
    let llamadas = 0
    const produccion = {
      franjaActual: async () => ({ franja: 'Tarde', fecha: DIA }),
      generarAutomatica: async () => {
        llamadas++
        if (llamadas === 1) throw new Error('sin conexión')
        return { orden: { id: 1, items: [] }, franja: 'Tarde', fecha: DIA, omitidos: [] }
      },
    }
    const p = iniciarProgramadorProduccion({ produccion, intervaloMs: 1_000_000, log: sinLog })
    await new Promise((r) => setImmediate(r)) // deja terminar la revisión inicial
    await p.revisar()
    await p.revisar()
    p.detener()
    assert.equal(llamadas, 2)
  })
})
