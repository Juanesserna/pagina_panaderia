// Pedidos (ventas con canal "encargo") por HTTP. Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
// Escenario: Pan pedido (se produce: 100 g de harina, 2 min, $1.000) y Gaseosa pedido (no se produce, $3.000).
// Una compra deja 5 kg de harina. El stock de productos se pone directo (en la app sube al completar una orden).
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { hoyColombia } from '../src/domain/compras/Compra.js'
import { AlmacenArchivosMemoria } from '../src/infrastructure/archivos/AlmacenArchivos.js'
import { sufijoDePersona } from './nombres.js'
import { borrarCuentas, sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const persona = sufijoDePersona(sufijo)
const IMG = 'https://placehold.co/600x400?text=Pan'
const PASSWORD = process.env.SEED_ADMIN_PASSWORD
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const enHoras = (h) => new Date(Date.now() + h * 3_600_000).toISOString()
const enDias = (dias) => {
  const [y, m, d] = hoyColombia().split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10)
}

function pruebas(nombre, overrides, ponerStock, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let sesion
    let api
    let container
    let harina
    let pan
    let gaseosa
    let cliente
    let generico
    let pedido
    let orden
    const n = (texto) => `${texto} ${sufijo}`
    const stock = async (p) => (await api.get(`/api/productos/${p.id}`)).body.stock
    const stockInsumo = async (i) => (await api.get(`/api/insumos/${i.id}`)).body.stockActual
    const nuevoPedido = (extra = {}) => api.post('/api/pedidos', {
      idCliente: cliente.id, metodo: 'transferencia', pagoUnico: false, fechaEntrega: enHoras(48),
      items: [{ idProducto: pan.id, cantidad: 5 }, { idProducto: gaseosa.id, cantidad: 2 }], ...extra,
    })
    const estado = (id, body) => api.patch(`/api/pedidos/${id}/estado`, body)

    test.before(async () => {
      container = await buildContainer({ ...overrides(), almacenArchivos: new AlmacenArchivosMemoria() })
      app = await createApp(container)
      sesion = {
        vendedor: await sesionDe(app, container, 'Vendedor', persona, sufijo),
      }
      const login = await request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: PASSWORD })
      const auth = { Authorization: `Bearer ${login.body.token}` }
      api = {
        get: (url) => request(app).get(url).set(auth),
        post: (url, body) => request(app).post(url).set(auth).send(body),
        put: (url, body) => request(app).put(url).set(auth).send(body),
        patch: (url, body) => request(app).patch(url).set(auth).send(body),
      }

      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      const catInsumo = categorias.body.find((c) => c.tipo === 'insumo' && c.activa)
      const catProducto = categorias.body.find((c) => c.tipo === 'producto' && c.activa)
      harina = (await api.post('/api/insumos', {
        nombre: n('Harina pedido'), idCategoria: catInsumo.id, idUnidadMedida: unidades.body.find((u) => u.abreviatura === 'kg').id,
      })).body
      const proveedor = (await api.post('/api/proveedores', {
        nombre: n('Proveedor pedido'), nit: `8${sufijo}1`, nombreContacto: 'Ana Prueba',
        telefono: '604 555 0198', email: `ped${sufijo}@ejemplo.com`, direccion: 'Calle 10 # 43A-55',
      })).body
      await api.post('/api/compras', {
        idProveedor: proveedor.id, numeroFactura: `PD-${sufijo}`, fechaFactura: hoyColombia(), horaFactura: '08:00',
        descuento: 0, ivaTotal: 0, notas: null,
        detalle: [{ idInsumo: harina.id, cantidad: 5, valorUnitario: 2000, descuento: 0, fechaVencimiento: enDias(30) }],
      })
      pan = (await api.post('/api/productos', {
        nombre: n('Pan pedido'), idCategoria: catProducto.id, precio: 1000, imagen: IMG, tiempoProduccion: 2,
        receta: [{ origen: 'INSUMO', idComponente: harina.id, cantidad: 100, unidad: 'g' }],
      })).body
      gaseosa = (await api.post('/api/productos', {
        nombre: n('Gaseosa pedido'), idCategoria: catProducto.id, precio: 3000, imagen: IMG, requiereProduccion: false,
      })).body
      assert.ok(harina.id && pan.id && gaseosa.id)
      await ponerStock(container, pan.id, 0)
      await ponerStock(container, gaseosa.id, 1)

      cliente = (await api.post('/api/clientes', { nombre: `Cliente Pedido ${persona}`, tipoDocumento: 'CC', numeroDocumento: `7${sufijo}` })).body
      generico = (await api.get('/api/clientes?limite=1')).body[0]
      assert.equal(generico.generico, true)
    })

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/pedidos')).status, 401)
    })

    test('El Vendedor solo consulta: ve la lista, pero crear → 403', async () => {
      const vendedor = sesion.vendedor
      assert.equal((await request(app).get('/api/pedidos').set(vendedor)).status, 200)
      const r = await request(app).post('/api/pedidos').set(vendedor).send({
        idCliente: cliente.id, metodo: 'transferencia', pagoUnico: true, fechaEntrega: enHoras(48),
        items: [{ idProducto: gaseosa.id, cantidad: 1 }],
      })
      assert.equal(r.status, 403)
    })

    test('Crear: cliente genérico, entrega pasada o muy lejana → 400', async () => {
      assert.equal((await nuevoPedido({ idCliente: generico.id })).status, 400)
      assert.equal((await nuevoPedido({ fechaEntrega: enHoras(-1) })).status, 400)
      assert.equal((await nuevoPedido({ fechaEntrega: enHoras(24 * 200) })).status, 400)
      assert.equal((await nuevoPedido({ fechaEntrega: 'mañana' })).status, 400)
    })

    test('Crear: no descuenta stock, guarda la entrega y no aparece en Ventas', async () => {
      const r = await nuevoPedido()
      assert.equal(r.status, 201)
      pedido = r.body
      assert.equal(pedido.canal, 'encargo')
      assert.equal(pedido.estado, 'pendiente')
      assert.equal(pedido.total, 5 * 1000 + 2 * 3000)
      assert.equal(pedido.pagosPermitidos, 2)
      assert.equal(pedido.idOrden, null)
      assert.ok(new Date(pedido.fechaEntrega) > new Date())
      assert.equal(await stock(gaseosa), 1)
      assert.ok((await api.get('/api/pedidos')).body.some((p) => p.id === pedido.id))
      assert.ok(!(await api.get('/api/ventas')).body.some((v) => v.id === pedido.id))
      assert.equal((await api.get(`/api/ventas/${pedido.id}`)).status, 404)
    })

    test('Sin el primer comprobante no se produce ni se genera la orden → 409', async () => {
      assert.equal((await estado(pedido.id, { estado: 'en proceso' })).status, 409)
      assert.equal((await api.post(`/api/pedidos/${pedido.id}/orden`)).status, 409)
    })

    test('Primer comprobante (50 %) → pago parcial', async () => {
      const r = await api.put(`/api/pedidos/${pedido.id}/comprobantes/1`, { imagen: PNG })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'pago parcial')
      assert.match(r.body.comprobantes[0].url, /^data:image\/png;base64,/)
    })

    test('Generar orden: solo admin; incluye lo que se produce y omite lo demás; una sola activa', async () => {
      const vendedor = await request(app).post(`/api/pedidos/${pedido.id}/orden`).set(sesion.vendedor)
      assert.equal(vendedor.status, 403)

      const r = await api.post(`/api/pedidos/${pedido.id}/orden`)
      assert.equal(r.status, 201)
      orden = r.body.orden
      assert.deepEqual(orden.items.map((i) => [i.idProducto, i.cantidadSolicitada]), [[pan.id, 5]])
      assert.deepEqual(r.body.omitidos.map((o) => o.idProducto), [gaseosa.id])
      assert.equal(r.body.pedido.idOrden, orden.id)
      assert.equal((await api.get(`/api/produccion/ordenes/${orden.id}`)).body.idPedido, pedido.id)
      assert.equal(await stockInsumo(harina), 4.5)
      assert.equal((await api.get('/api/pedidos')).body.find((p) => p.id === pedido.id).idOrden, orden.id)

      assert.equal((await api.post(`/api/pedidos/${pedido.id}/orden`)).status, 409)
    })

    test('Completar: si el stock no alcanza → 409 con los faltantes; con stock lo descuenta', async () => {
      await estado(pedido.id, { estado: 'en proceso' })
      const r = await estado(pedido.id, { estado: 'completado' })
      assert.equal(r.status, 409)
      assert.deepEqual(r.body.details.map((d) => d.idProducto).sort(), [pan.id, gaseosa.id].sort())
      assert.equal((await api.get(`/api/pedidos/${pedido.id}`)).body.estado, 'en proceso')

      await ponerStock(container, pan.id, 10)
      await ponerStock(container, gaseosa.id, 5)
      const ok = await estado(pedido.id, { estado: 'completado' })
      assert.equal(ok.status, 200)
      assert.equal(await stock(pan), 5)
      assert.equal(await stock(gaseosa), 3)
    })

    test('Anular: admin con contraseña; devuelve el stock y cancela la orden abierta (insumos de vuelta)', async () => {
      const vendedor = await request(app).patch(`/api/pedidos/${pedido.id}/estado`)
        .set(sesion.vendedor).send({ estado: 'anulado', password: PASSWORD })
      assert.equal(vendedor.status, 403)
      assert.equal((await estado(pedido.id, { estado: 'anulado', password: 'mala-clave' })).status, 400)

      const r = await estado(pedido.id, { estado: 'anulado', password: PASSWORD, motivo: 'El cliente canceló' })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'anulado')
      assert.equal(r.body.idOrden, null)
      assert.equal(await stock(pan), 10)
      assert.equal(await stock(gaseosa), 5)
      assert.equal((await api.get(`/api/produccion/ordenes/${orden.id}`)).body.estado, 'cancelado')
      assert.equal(await stockInsumo(harina), 5)
      assert.equal((await api.post(`/api/pedidos/${pedido.id}/orden`)).status, 409)
    })

    test('Si la orden se cancela en Producción, el pedido puede generar otra', async () => {
      const otro = (await nuevoPedido({ pagoUnico: true, items: [{ idProducto: pan.id, cantidad: 2 }] })).body
      const conPago = await api.put(`/api/pedidos/${otro.id}/comprobantes/1`, { imagen: PNG })
      assert.equal(conPago.body.estado, 'pendiente') // pago único: con el comprobante queda cubierto
      const primera = (await api.post(`/api/pedidos/${otro.id}/orden`)).body.orden
      assert.equal((await api.post(`/api/produccion/ordenes/${primera.id}/cancelar`, { password: PASSWORD })).status, 200)
      const segunda = await api.post(`/api/pedidos/${otro.id}/orden`)
      assert.equal(segunda.status, 201)
      assert.notEqual(segunda.body.orden.id, primera.id)

      // Anular un pedido no completado no toca el stock
      await estado(otro.id, { estado: 'anulado', password: PASSWORD })
      assert.equal(await stock(pan), 10)
    })

    test('Si la orden del pedido produce menos de lo pedido, se crea otra orden con lo que faltó', async () => {
      const ped = (await nuevoPedido({ pagoUnico: true, items: [{ idProducto: pan.id, cantidad: 3 }] })).body
      await api.put(`/api/pedidos/${ped.id}/comprobantes/1`, { imagen: PNG })
      const primera = (await api.post(`/api/pedidos/${ped.id}/orden`)).body.orden

      const r = await api.patch(`/api/produccion/ordenes/${primera.id}/productos/${pan.id}`, { estado: 'completado', cantidadProducida: 1 })
      assert.equal(r.status, 200, r.body.message)
      assert.equal(r.body.estado, 'completado')
      assert.ok(r.body.ordenAdicional?.id, JSON.stringify(r.body.ordenAdicional))
      const adicional = (await api.get(`/api/produccion/ordenes/${r.body.ordenAdicional.id}`)).body
      assert.equal(adicional.idPedido, ped.id)
      assert.deepEqual(adicional.items.map((i) => [i.idProducto, i.cantidadSolicitada]), [[pan.id, 2]])
      assert.equal((await api.get(`/api/pedidos/${ped.id}`)).body.idOrden, adicional.id)
      assert.equal((await api.post(`/api/pedidos/${ped.id}/orden`)).status, 409) // ya tiene una abierta

      // La adicional produce lo que faltaba: no se crea otra y ya no hay nada que generar
      const fin = await api.patch(`/api/produccion/ordenes/${adicional.id}/productos/${pan.id}`, { estado: 'completado', cantidadProducida: 2 })
      assert.equal(fin.body.ordenAdicional, null)
      const otra = await api.post(`/api/pedidos/${ped.id}/orden`)
      assert.equal(otra.status, 409)
      assert.match(otra.body.message, /Ya se produjo todo/)

      // Avisos: las dos órdenes del pedido se crearon y terminaron
      const avisos = (await api.get('/api/notificaciones')).body
      const de = (idOrden) => avisos.filter((x) => x.idOrden === idOrden).map((x) => x.tipo).sort()
      assert.deepEqual(de(primera.id), ['ORDEN_CREADA', 'ORDEN_TERMINADA'])
      assert.deepEqual(de(adicional.id), ['ORDEN_CREADA', 'ORDEN_TERMINADA'])
    })

    test('Una orden manual (sin pedido) que produce menos no genera otra', async () => {
      const manual = (await api.post('/api/produccion/ordenes', { items: [{ idProducto: pan.id, cantidad: 2 }] })).body
      const r = await api.patch(`/api/produccion/ordenes/${manual.id}/productos/${pan.id}`, { estado: 'completado', cantidadProducida: 1 })
      assert.equal(r.status, 200)
      assert.equal(r.body.ordenAdicional, undefined)
    })

    test('Si no alcanzan los insumos para la orden adicional, se avisa y el pedido puede generarla después', async () => {
      const panes = Math.floor((await stockInsumo(harina)) * 10) // 100 g por pan: usa toda la harina
      const ped = (await nuevoPedido({ pagoUnico: true, items: [{ idProducto: pan.id, cantidad: panes }] })).body
      await api.put(`/api/pedidos/${ped.id}/comprobantes/1`, { imagen: PNG })
      const primera = (await api.post(`/api/pedidos/${ped.id}/orden`)).body.orden
      const r = await api.patch(`/api/produccion/ordenes/${primera.id}/productos/${pan.id}`, { estado: 'completado', cantidadProducida: 0 })
      assert.equal(r.status, 200)
      assert.ok(r.body.ordenAdicional?.error)
      assert.equal(r.body.ordenAdicional.id, undefined)
      // Generarla a mano pide solo lo que falta (y tampoco alcanza todavía)
      assert.equal((await api.post(`/api/pedidos/${ped.id}/orden`)).status, 409)
    })
  })
}

const stockEnMemoria = async (container, id, cantidad) => {
  container.productoRepository.productos.find((p) => p.id === id).stock = cantidad
}
pruebas('Pedidos en memoria', () => ({ db: null }), stockEnMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
const stockEnBase = async (_container, id, cantidad) => {
  await db.consulta('UPDATE tb_producto SET stock_actual = $2 WHERE id_producto = $1', [id, cantidad])
}
pruebas('Pedidos en PostgreSQL', () => ({ db: conDb() }), stockEnBase, { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

// En la base de pruebas se borra lo creado. Las órdenes primero (su borrado quita el vínculo con el pedido).
test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  const deMisProductos = (tabla, id) =>
    `DELETE FROM ${tabla} WHERE ${id} IN (SELECT d.${id} FROM ${tabla === 'tb_ventas' ? 'tb_ventas_detalle' : 'tb_ordenes_detalle'} d
       JOIN tb_producto p USING (id_producto) WHERE p.nombre LIKE $1)`
  await db.consulta(deMisProductos('tb_ordenes_prod', 'id_orden'), [patron])
  await db.consulta(deMisProductos('tb_ventas', 'id_venta'), [patron])
  await db.consulta('DELETE FROM tb_detalle_fichas WHERE id_producto IN (SELECT id_producto FROM tb_producto WHERE nombre LIKE $1)', [patron])
  await db.consulta('DELETE FROM tb_producto WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_compras WHERE numero_factura = $1', [`PD-${sufijo}`])
  await db.consulta('DELETE FROM tb_insumo WHERE nombre LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_proveedor WHERE nombre_empresa LIKE $1', [patron])
  await db.consulta('DELETE FROM tb_clientes WHERE nombre LIKE $1', [`% ${persona}`])
  await borrarCuentas(db, persona)
  await db.cerrar()
})
