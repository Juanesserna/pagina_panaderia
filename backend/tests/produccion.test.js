// Órdenes de producción por HTTP. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL (ver tests/db.test.js)
// Escenario: Masa (intermedio, kg) = 500 g de harina + 2 huevos por kg.
//            Pan (terminado, und)  = 100 g de masa + 1 huevo, 3 min por unidad.
// Una compra deja 5 kg de harina y 30 huevos.
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { hoyColombia } from '../src/domain/compras/Compra.js'

const sufijo = String(Date.now()).slice(-7)
const IMG = 'https://placehold.co/600x400?text=Pan'
const PASSWORD = process.env.SEED_ADMIN_PASSWORD
const enDias = (dias) => {
  const [y, m, d] = hoyColombia().split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10)
}

function pruebas(nombre, overrides, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let api
    let harina
    let huevos
    let masa
    let pan
    let compra
    const n = (texto) => `${texto} ${sufijo}`
    const stock = async (insumo) => (await api.get(`/api/insumos/${insumo.id}`)).body.stockActual
    const stockProducto = async (p) => (await api.get(`/api/productos/${p.id}`)).body.stock
    const crearOrden = (items) => api.post('/api/produccion/ordenes', { items })

    test.before(async () => {
      app = await createApp(await buildContainer(overrides()))
      const login = await request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: PASSWORD })
      const auth = { Authorization: `Bearer ${login.body.token}` }
      api = {
        get: (url) => request(app).get(url).set(auth),
        post: (url, body) => request(app).post(url).set(auth).send(body),
        put: (url, body) => request(app).put(url).set(auth).send(body),
        patch: (url, body) => request(app).patch(url).set(auth).send(body),
        delete: (url, body) => request(app).delete(url).set(auth).send(body),
      }

      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      const catInsumo = categorias.body.find((c) => c.tipo === 'insumo' && c.activa)
      const catProducto = categorias.body.find((c) => c.tipo === 'producto' && c.activa)
      const unidad = (abrev) => unidades.body.find((u) => u.abreviatura === abrev).id
      harina = (await api.post('/api/insumos', { nombre: n('Harina prod'), idCategoria: catInsumo.id, idUnidadMedida: unidad('kg') })).body
      huevos = (await api.post('/api/insumos', { nombre: n('Huevos prod'), idCategoria: catInsumo.id, idUnidadMedida: unidad('und') })).body

      const proveedor = (await api.post('/api/proveedores', {
        nombre: n('Proveedor prod'), nit: `7${sufijo}1`, nombreContacto: 'Ana Prueba',
        telefono: '604 555 0199', email: `prod${sufijo}@ejemplo.com`, direccion: 'Calle 10 # 43A-55',
      })).body
      compra = (await api.post('/api/compras', {
        idProveedor: proveedor.id, numeroFactura: `P-${sufijo}`, fechaFactura: hoyColombia(), horaFactura: '08:00',
        descuento: 0, ivaTotal: 0, notas: null,
        detalle: [
          { idInsumo: harina.id, cantidad: 5, valorUnitario: 2000, descuento: 0, fechaVencimiento: enDias(30) },
          { idInsumo: huevos.id, cantidad: 30, valorUnitario: 500, descuento: 0, fechaVencimiento: enDias(10) },
        ],
      })).body

      masa = (await api.post('/api/productos', {
        nombre: n('Masa prod'), idCategoria: catProducto.id, tipo: 'INTERMEDIO', esVendible: false, unidadMedida: 'kg',
        tiempoProduccion: 10,
        receta: [
          { origen: 'INSUMO', idComponente: harina.id, cantidad: 500, unidad: 'g' },
          { origen: 'INSUMO', idComponente: huevos.id, cantidad: 2, unidad: 'und' },
        ],
      })).body
      pan = (await api.post('/api/productos', {
        nombre: n('Pan prod'), idCategoria: catProducto.id, precio: 1000, imagen: IMG, tiempoProduccion: 3,
        receta: [
          { origen: 'PRODUCTO', idComponente: masa.id, cantidad: 100, unidad: 'g' },
          { origen: 'INSUMO', idComponente: huevos.id, cantidad: 1, unidad: 'und' },
        ],
      })).body
    })

    let ordenPan
    let ordenMasa

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/produccion/ordenes')).status, 401)
    })

    test('Catálogo: solo productos activos que se producen y tienen receta', async () => {
      const r = await api.get('/api/produccion/catalogo')
      assert.equal(r.status, 200)
      const delPan = r.body.find((p) => p.id === pan.id)
      assert.equal(delPan.tiempoProduccion, 3)
      assert.equal(delPan.receta.length, 2)
      assert.ok(r.body.every((p) => p.receta.length > 0))
    })

    test('Crear: descuenta insumos (el intermedio por sus insumos) y calcula la fecha prevista', async () => {
      const r = await crearOrden([{ idProducto: pan.id, cantidad: 10 }])
      assert.equal(r.status, 201)
      ordenPan = r.body
      assert.equal(ordenPan.estado, 'pendiente')
      assert.equal(ordenPan.automatica, false)
      assert.deepEqual(ordenPan.historial.map((h) => h.estado), ['pendiente'])
      assert.equal(ordenPan.items[0].cantidadSolicitada, 10)
      assert.equal(ordenPan.items[0].unidad, 'und')
      // 10 × 3 min = 30 min
      assert.equal(new Date(ordenPan.fechaPrevista) - new Date(ordenPan.fechaSolicitud), 30 * 60_000)
      // 10 panes = 1 kg de masa (0,5 kg de harina + 2 huevos) + 10 huevos
      assert.equal(await stock(harina), 4.5)
      assert.equal(await stock(huevos), 18)
    })

    test('Si un insumo no alcanza para toda la cantidad → 409 con los faltantes y nada cambia', async () => {
      const antes = (await api.get('/api/produccion/ordenes')).body.length
      const r = await crearOrden([{ idProducto: masa.id, cantidad: 10 }])
      assert.equal(r.status, 409)
      assert.match(r.body.message, new RegExp(n('Harina prod')))
      assert.match(r.body.message, new RegExp(n('Huevos prod')))
      assert.deepEqual(r.body.details.map((d) => d.falta).sort(), [0.5, 2])
      assert.equal(await stock(harina), 4.5)
      assert.equal(await stock(huevos), 18)
      assert.equal((await api.get('/api/produccion/ordenes')).body.length, antes)
    })

    test('Si alcanza justo (lo necesario = lo disponible), sí se crea', async () => {
      const r = await crearOrden([{ idProducto: masa.id, cantidad: 9 }])
      assert.equal(r.status, 201)
      ordenMasa = r.body
      assert.equal(await stock(harina), 0)
      assert.equal(await stock(huevos), 0)
    })

    test('Cancelar: exige la contraseña y devuelve los insumos', async () => {
      const mala = await api.post(`/api/produccion/ordenes/${ordenMasa.id}/cancelar`, { password: 'no-es' })
      assert.equal(mala.status, 400)
      const r = await api.post(`/api/produccion/ordenes/${ordenMasa.id}/cancelar`, { password: PASSWORD })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'cancelado')
      assert.equal(await stock(harina), 4.5)
      assert.equal(await stock(huevos), 18)
      const otraVez = await api.post(`/api/produccion/ordenes/${ordenMasa.id}/cancelar`, { password: PASSWORD })
      assert.equal(otraVez.status, 409)
    })

    test('Editar: recalcula insumos y fecha prevista', async () => {
      const r = await api.put(`/api/produccion/ordenes/${ordenPan.id}`, { items: [{ idProducto: pan.id, cantidad: 5 }] })
      assert.equal(r.status, 200)
      assert.equal(r.body.items[0].cantidadSolicitada, 5)
      assert.equal(new Date(r.body.fechaPrevista) - new Date(r.body.fechaSolicitud), 15 * 60_000)
      assert.equal(await stock(harina), 4.75)
      assert.equal(await stock(huevos), 24)
      // Si al editar no alcanza, la orden queda como estaba
      const mucho = await api.put(`/api/produccion/ordenes/${ordenPan.id}`, { items: [{ idProducto: pan.id, cantidad: 1000 }] })
      assert.equal(mucho.status, 409)
      assert.equal((await api.get(`/api/produccion/ordenes/${ordenPan.id}`)).body.items[0].cantidadSolicitada, 5)
      assert.equal(await stock(harina), 4.75)
      assert.equal(await stock(huevos), 24)
    })

    test('Una compra cuyos lotes ya se usaron no se puede anular', async () => {
      const r = await api.patch(`/api/compras/${compra.id}/estado`, { estado: 'anulada' })
      assert.equal(r.status, 409)
    })

    test('Estados: avanzan por producto; al completar sube el stock del producto', async () => {
      const base = `/api/produccion/ordenes/${ordenPan.id}/productos/${pan.id}`
      const proceso = await api.patch(base, { estado: 'en proceso' })
      assert.equal(proceso.status, 200)
      assert.equal(proceso.body.estado, 'en proceso')
      assert.equal(proceso.body.items[0].estado, 'en proceso')
      assert.equal((await api.patch(base, { estado: 'en proceso' })).status, 409)
      assert.equal((await api.patch(base, { estado: 'completado' })).status, 400) // falta la cantidad producida

      const antes = await stockProducto(pan)
      const fin = await api.patch(base, { estado: 'completado', cantidadProducida: 4 })
      assert.equal(fin.status, 200)
      assert.equal(fin.body.estado, 'completado')
      assert.equal(fin.body.items[0].cantidadProducida, 4)
      assert.ok(fin.body.fechaFabricacion)
      assert.deepEqual(fin.body.historial.map((h) => h.estado), ['pendiente', 'en proceso', 'completado'])
      assert.equal(await stockProducto(pan), antes + 4)

      // Una orden terminada ya no cambia
      assert.equal((await api.put(`/api/produccion/ordenes/${ordenPan.id}`, { items: [{ idProducto: pan.id, cantidad: 5 }] })).status, 409)
      assert.equal((await api.post(`/api/produccion/ordenes/${ordenPan.id}/cancelar`, { password: PASSWORD })).status, 409)
    })

    test('Editar con un producto completado: no se puede quitar ni cambiar; cancelar devuelve solo lo pendiente', async () => {
      const orden = (await crearOrden([{ idProducto: pan.id, cantidad: 2 }, { idProducto: masa.id, cantidad: 1 }])).body
      assert.equal(await stock(harina), 4.75 - 0.1 - 0.5)
      await api.patch(`/api/produccion/ordenes/${orden.id}/productos/${pan.id}`, { estado: 'completado', cantidadProducida: 2 })
      const quitar = await api.put(`/api/produccion/ordenes/${orden.id}`, { items: [{ idProducto: masa.id, cantidad: 1 }] })
      assert.equal(quitar.status, 400)
      const cambiar = await api.put(`/api/produccion/ordenes/${orden.id}`, {
        items: [{ idProducto: pan.id, cantidad: 3 }, { idProducto: masa.id, cantidad: 1 }],
      })
      assert.equal(cambiar.status, 400)
      const r = await api.post(`/api/produccion/ordenes/${orden.id}/cancelar`, { password: PASSWORD })
      assert.equal(r.body.estado, 'cancelado')
      // Vuelve la masa (0,5 kg), no lo que gastaron los panes completados (0,1 kg)
      assert.equal(await stock(harina), 4.65)
    })

    test('Eliminar: solo pendientes y con contraseña; devuelve todo', async () => {
      const orden = (await crearOrden([{ idProducto: masa.id, cantidad: 1 }])).body
      assert.equal(await stock(harina), 4.15)
      assert.equal((await api.delete(`/api/produccion/ordenes/${orden.id}`, { password: 'no-es' })).status, 400)
      assert.equal((await api.delete(`/api/produccion/ordenes/${orden.id}`, { password: PASSWORD })).status, 204)
      assert.equal((await api.get(`/api/produccion/ordenes/${orden.id}`)).status, 404)
      assert.equal(await stock(harina), 4.65)
      // Una orden que ya no está pendiente no se elimina
      assert.equal((await api.delete(`/api/produccion/ordenes/${ordenPan.id}`, { password: PASSWORD })).status, 409)
    })

    test('Validaciones: sin productos, repetidos, inexistentes, que no se producen o sin receta', async () => {
      assert.equal((await crearOrden([])).status, 400)
      assert.equal((await crearOrden([{ idProducto: pan.id, cantidad: 1 }, { idProducto: pan.id, cantidad: 2 }])).status, 400)
      assert.equal((await crearOrden([{ idProducto: pan.id, cantidad: 0 }])).status, 400)
      assert.equal((await crearOrden([{ idProducto: 999999, cantidad: 1 }])).status, 400)
      const reventa = (await api.post('/api/productos', {
        nombre: n('Gaseosa prod'), idCategoria: pan.idCategoria, precio: 2000, imagen: IMG, requiereProduccion: false,
      })).body
      assert.equal((await crearOrden([{ idProducto: reventa.id, cantidad: 1 }])).status, 400)
      const sinReceta = (await api.post('/api/productos', {
        nombre: n('Sin receta prod'), idCategoria: pan.idCategoria, precio: 2000, imagen: IMG, tiempoProduccion: 2,
      })).body
      assert.equal((await crearOrden([{ idProducto: sinReceta.id, cantidad: 1 }])).status, 400)
    })

    test('El listado trae las órdenes con su estado calculado', async () => {
      const r = await api.get('/api/produccion/ordenes')
      assert.equal(r.status, 200)
      const propia = r.body.find((o) => o.id === ordenPan.id)
      assert.equal(propia.estado, 'completado')
      assert.equal(propia.items[0].nombre, pan.nombre)
    })
  })
}

pruebas('Producción en memoria', () => ({ db: null }))

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
pruebas('Producción en PostgreSQL', () => ({ db: conDb() }), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

// En la base de pruebas se borra lo creado: órdenes (con su consumo), productos, compras, insumos y proveedor
test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  await db.consulta(
    `DELETE FROM tb_ordenes_prod WHERE id_orden IN (
       SELECT d.id_orden FROM tb_ordenes_detalle d JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`,
    [patron]
  )
  await db.consulta(`DELETE FROM tb_detalle_fichas WHERE id_producto IN (SELECT id_producto FROM tb_producto WHERE nombre LIKE $1)`, [patron])
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_compras WHERE numero_factura = $1', [`P-${sufijo}`])
  await db.consulta('DELETE FROM tb_insumo WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_proveedor WHERE nombre_empresa LIKE $1', [patron])
  await db.cerrar()
})
