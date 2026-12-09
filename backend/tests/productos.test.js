// Productos y fichas técnicas por HTTP. Las mismas pruebas corren:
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
import { ProductoRepositoryPostgres } from '../src/infrastructure/productos/ProductoRepositories.js'
import { Producto } from '../src/domain/productos/Producto.js'

const sufijo = String(Date.now()).slice(-7)
// Todo producto vendible necesita imagen
const IMG = 'https://placehold.co/600x400?text=Producto'

// El stock no se edita por la API (lo mueven Producción y Ventas): en las pruebas se pone directo
function contenedorMemoria() {
  let contenedor
  const ponerStock = async (id, stock) => {
    const p = contenedor.productoRepository.productos.find((x) => x.id === id)
    p.stock = stock
  }
  return {
    armar: async () => (contenedor = await buildContainer({ db: null })),
    ponerStock,
  }
}

function contenedorPostgres(db) {
  return {
    armar: () => buildContainer({ db }),
    ponerStock: (id, stock) => db.consulta('UPDATE tb_producto SET stock_actual = $2 WHERE id_producto = $1', [id, stock]),
  }
}

function pruebas(nombre, crear, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let api
    let ponerStock
    let categoria
    let categoriaInsumo
    let harina
    let huevos
    let leche
    const n = (texto) => `${texto} ${sufijo}`

    test.before(async () => {
      const armado = crear()
      ponerStock = armado.ponerStock
      app = await createApp(await armado.armar())
      const login = await request(app).post('/api/auth/login')
        .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })
      const auth = { Authorization: `Bearer ${login.body.token}` }
      api = {
        get: (url) => request(app).get(url).set(auth),
        post: (url, body) => request(app).post(url).set(auth).send(body),
        put: (url, body) => request(app).put(url).set(auth).send(body),
        patch: (url, body) => request(app).patch(url).set(auth).send(body),
        delete: (url) => request(app).delete(url).set(auth),
      }

      const [categorias, unidades] = await Promise.all([api.get('/api/categorias'), api.get('/api/catalogos/unidades')])
      categoria = categorias.body.find((c) => c.tipo === 'producto' && c.activa)
      categoriaInsumo = categorias.body.find((c) => c.tipo === 'insumo' && c.activa)
      const unidad = (abrev) => unidades.body.find((u) => u.abreviatura === abrev).id
      const insumo = async (nombre, abrev) => (await api.post('/api/insumos', {
        nombre: n(nombre), idCategoria: categoriaInsumo.id, idUnidadMedida: unidad(abrev),
      })).body
      harina = await insumo('Harina productos', 'kg')
      huevos = await insumo('Huevos productos', 'und')
      leche = await insumo('Leche productos', 'L')
    })

    const crearProd = (extra) =>
      api.post('/api/productos', { idCategoria: categoria.id, tiempoProduccion: 5, imagen: IMG, ...extra })
    const lineaHarina = (cantidad = 1000) => ({ origen: 'INSUMO', idComponente: harina.id, cantidad, unidad: 'g' })
    const compProducto = (p, cantidad = 100) => ({ origen: 'PRODUCTO', idComponente: p.id, cantidad, unidad: 'g' })
    const masa = async (nombre, extra = {}) => (await crearProd({
      nombre: n(nombre), tipo: 'INTERMEDIO', esVendible: false, unidadMedida: 'kg', receta: [lineaHarina()], ...extra,
    })).body

    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/productos')).status, 401)
    })

    test('Tienda: catálogo público sin sesión, solo lo que se puede comprar y sin datos internos', async () => {
      const enVenta = (await crearProd({ nombre: n('Tienda en venta'), precio: 5000 })).body
      const pocoStock = (await crearProd({ nombre: n('Tienda stock bajo'), precio: 5000, stockMinimo: 10 })).body
      const agotado = (await crearProd({ nombre: n('Tienda agotado'), precio: 5000 })).body
      const inactivo = (await crearProd({ nombre: n('Tienda inactivo'), precio: 5000 })).body
      const reventa = (await crearProd({ nombre: n('Tienda reventa'), precio: 5000, requiereProduccion: false, tiempoProduccion: null })).body
      const noVendible = await masa('Tienda masa')
      await ponerStock(enVenta.id, 20)
      await ponerStock(pocoStock.id, 3)
      await ponerStock(inactivo.id, 20)
      await ponerStock(reventa.id, 20)
      await ponerStock(noVendible.id, 20)
      assert.equal((await api.patch(`/api/productos/${inactivo.id}/estado`, { estado: 'INACTIVO' })).status, 200)

      const r = await request(app).get('/api/tienda/productos')
      assert.equal(r.status, 200)
      const ids = r.body.map((p) => p.id)
      assert.ok(ids.includes(enVenta.id))
      assert.ok(ids.includes(pocoStock.id))
      for (const fuera of [agotado, inactivo, reventa, noVendible]) assert.ok(!ids.includes(fuera.id), fuera.nombre)

      const visto = r.body.find((p) => p.id === enVenta.id)
      assert.deepEqual(Object.keys(visto).sort(), ['categoria', 'id', 'idCategoria', 'imagen', 'nombre', 'precio', 'unidadMedida'])
      assert.equal(visto.precio, 5000)
      assert.equal(visto.categoria, categoria.nombre)
    })

    test('Tienda: el resto de la API sigue pidiendo sesión', async () => {
      assert.equal((await request(app).get('/api/tienda/otra')).status, 401)
      assert.equal((await request(app).get(`/api/productos/1`)).status, 401)
    })

    test('Crear: nace con stock 0 (Agotado), con categoría por id y su nombre', async () => {
      const r = await crearProd({ nombre: n('Pan Integral'), precio: 4000 })
      assert.equal(r.status, 201)
      assert.equal(r.body.nombre, n('Pan Integral'))
      assert.equal(r.body.stock, 0)
      assert.equal(r.body.estado, 'AGOTADO')
      assert.equal(r.body.activo, true)
      assert.equal(r.body.idCategoria, categoria.id)
      assert.equal(r.body.categoria, categoria.nombre)
    })

    test('El stock no se envía al crear ni al editar → 400', async () => {
      const crear = await crearProd({ nombre: n('Con stock'), precio: 1000, stock: 20 })
      assert.equal(crear.status, 400)
      const p = (await crearProd({ nombre: n('Sin stock enviado'), precio: 1000 })).body
      const editar = await api.put(`/api/productos/${p.id}`, { stock: 5 })
      assert.equal(editar.status, 400)
    })

    test('Categoría: debe existir, ser de productos y estar activa', async () => {
      const inexistente = await crearProd({ nombre: n('Cat inexistente'), precio: 1000, idCategoria: 999999 })
      assert.equal(inexistente.status, 400)
      const deInsumo = await crearProd({ nombre: n('Cat de insumo'), precio: 1000, idCategoria: categoriaInsumo.id })
      assert.equal(deInsumo.status, 400)
      const inactiva = (await api.post('/api/categorias', {
        nombre: n('Cat inactiva'), tipo: 'producto', urlImagen: IMG,
      })).body
      await api.patch(`/api/categorias/${inactiva.id}/estado`, { activa: false })
      const r = await crearProd({ nombre: n('Cat apagada'), precio: 1000, idCategoria: inactiva.id })
      assert.equal(r.status, 400)
      await api.delete(`/api/categorias/${inactiva.id}`)
    })

    test('Imagen javascript: → 400', async () => {
      const r = await crearProd({ nombre: n('Producto Malo'), precio: 1000, imagen: 'javascript:alert(1)' })
      assert.equal(r.status, 400)
      assert.equal(r.body.code, 'VALIDATION_ERROR')
    })

    test('PUT actualiza nombre y precio y conserva el stock', async () => {
      const creado = (await crearProd({ nombre: n('Para Actualizar'), precio: 3000 })).body
      await ponerStock(creado.id, 7)
      const r = await api.put(`/api/productos/${creado.id}`, { nombre: n('Actualizado'), precio: 3500 })
      assert.equal(r.status, 200)
      assert.equal(r.body.nombre, n('Actualizado'))
      assert.equal(r.body.precio, 3500)
      assert.equal(r.body.stock, 7)
    })

    test('PATCH estado → 200; AGOTADO no se acepta al crear ni al cambiar estado', async () => {
      const p = (await crearProd({ nombre: n('Para Cambiar Estado'), precio: 2000 })).body
      const r = await api.patch(`/api/productos/${p.id}/estado`, { estado: 'INACTIVO' })
      assert.equal(r.status, 200)
      assert.equal(r.body.estado, 'INACTIVO')
      assert.equal(r.body.activo, false)
      assert.equal((await api.patch(`/api/productos/${p.id}/estado`, { estado: 'AGOTADO' })).status, 400)
      assert.equal((await crearProd({ nombre: n('Estado malo'), precio: 1000, estado: 'AGOTADO' })).status, 400)
    })

    test('DELETE → 204 y luego 404', async () => {
      const p = (await crearProd({ nombre: n('Para Eliminar'), precio: 1000 })).body
      assert.equal((await api.delete(`/api/productos/${p.id}`)).status, 204)
      const r = await api.get(`/api/productos/${p.id}`)
      assert.equal(r.status, 404)
      assert.equal(r.body.code, 'NOT_FOUND')
    })

    test('Ficha técnica: líneas en g, ml o und de la misma familia del componente', async () => {
      const enKg = await crearProd({ nombre: n('Masa kg'), tipo: 'INTERMEDIO', esVendible: false, receta: [{ ...lineaHarina(1), unidad: 'kg' }] })
      assert.equal(enKg.status, 400)
      const familiaMala = await crearProd({
        nombre: n('Masa ml'), tipo: 'INTERMEDIO', esVendible: false, receta: [{ ...lineaHarina(), unidad: 'ml' }],
      })
      assert.equal(familiaMala.status, 400)
      const ok = await crearProd({
        nombre: n('Masa g'), tipo: 'INTERMEDIO', esVendible: false,
        receta: [lineaHarina(), { origen: 'INSUMO', idComponente: huevos.id, cantidad: 2, unidad: 'und' },
          { origen: 'INSUMO', idComponente: leche.id, cantidad: 250, unidad: 'ml', nombre: 'cualquier cosa' }],
      })
      assert.equal(ok.status, 201)
      assert.deepEqual(ok.body.receta.map((l) => [l.unidad, l.cantidad]), [['g', 1000], ['und', 2], ['ml', 250]])
      // El nombre de cada línea lo pone el servidor
      assert.equal(ok.body.receta[2].nombre, leche.nombre)
    })

    test('Ficha técnica: un insumo inexistente o inactivo no se agrega', async () => {
      const noExiste = await crearProd({
        nombre: n('Masa fantasma'), tipo: 'INTERMEDIO', esVendible: false, receta: [{ ...lineaHarina(), idComponente: 999999 }],
      })
      assert.equal(noExiste.status, 400)
      const apagado = (await api.post('/api/insumos', {
        nombre: n('Insumo apagado'), idCategoria: categoriaInsumo.id, idUnidadMedida: harina.idUnidadMedida, activo: false,
      })).body
      const r = await crearProd({
        nombre: n('Masa con apagado'), tipo: 'INTERMEDIO', esVendible: false, receta: [{ ...lineaHarina(), idComponente: apagado.id }],
      })
      assert.equal(r.status, 400)
    })

    test('Intermedio no vendible: sin precio ni imagen, aunque se envíen', async () => {
      const r = await crearProd({ nombre: n('Masa X'), tipo: 'INTERMEDIO', esVendible: false, precio: 500 })
      assert.equal(r.status, 201)
      assert.equal(r.body.esVendible, false)
      assert.equal(typeof r.body.id, 'number')
      assert.equal(r.body.codigo, undefined)
      assert.equal(r.body.imagen, null)
      assert.equal(r.body.precio, 0)
    })

    test('Un Intermedio que deja de ser vendible pierde la imagen', async () => {
      const m = (await crearProd({ nombre: n('Masa venta'), tipo: 'INTERMEDIO', esVendible: true, precio: 8000 })).body
      assert.equal(m.imagen, IMG)
      const r = await api.put(`/api/productos/${m.id}`, { esVendible: false, precio: 0 })
      assert.equal(r.status, 200)
      assert.equal(r.body.imagen, null)
    })

    test('Terminado no vendible, vendible sin precio o sin imagen → 400', async () => {
      assert.equal((await crearProd({ nombre: n('Pastel malo'), tipo: 'TERMINADO', esVendible: false, precio: 1000 })).status, 400)
      assert.equal((await crearProd({ nombre: n('Sin precio'), precio: 0 })).status, 400)
      assert.equal((await crearProd({ nombre: n('Pan sin foto'), precio: 1000, imagen: undefined })).status, 400)
      const sinFoto = await crearProd({ nombre: n('Masa sin foto'), tipo: 'INTERMEDIO', esVendible: false, imagen: undefined })
      assert.equal(sinFoto.status, 201)
    })

    test('Nombre duplicado (sin distinguir mayúsculas ni espacios) → 409', async () => {
      await masa('Masa Dup')
      const r = await crearProd({ nombre: `  masa   dup ${sufijo}`, tipo: 'INTERMEDIO', esVendible: false })
      assert.equal(r.status, 409)
      const otro = await masa('Masa Dup 2')
      const renombrar = await api.put(`/api/productos/${otro.id}`, { nombre: n('MASA DUP') })
      assert.equal(renombrar.status, 409)
    })

    test('El tipo no se puede modificar → 400', async () => {
      const m = await masa('Masa Tipo')
      assert.equal((await api.put(`/api/productos/${m.id}`, { tipo: 'TERMINADO' })).status, 400)
    })

    test('Componentes: un Terminado o un Intermedio sin receta no sirven; un Intermedio solo lleva insumos', async () => {
      const terminado = (await crearProd({ nombre: n('Pastel A'), precio: 5000 })).body
      assert.equal((await crearProd({ nombre: n('Pastel B'), precio: 5000, receta: [compProducto(terminado)] })).status, 400)
      const sinReceta = await masa('Masa vacía', { receta: [] })
      assert.equal((await crearProd({ nombre: n('Pastel C'), precio: 5000, receta: [compProducto(sinReceta)] })).status, 400)
      const conReceta = await masa('Masa A')
      const r = await crearProd({ nombre: n('Masa B'), tipo: 'INTERMEDIO', esVendible: false, receta: [compProducto(conReceta)] })
      assert.equal(r.status, 400)
    })

    test('Un Intermedio usado en una receta no se elimina ni se inactiva (409)', async () => {
      const m = await masa('Masa Uso')
      const pastel = await crearProd({ nombre: n('Pastel Uso'), precio: 5000, receta: [compProducto(m, 80)] })
      assert.equal(pastel.status, 201)
      assert.equal(pastel.body.receta[0].nombre, m.nombre)

      assert.equal((await api.delete(`/api/productos/${m.id}`)).status, 409)
      assert.equal((await api.patch(`/api/productos/${m.id}/estado`, { estado: 'INACTIVO' })).status, 409)
      assert.equal((await api.put(`/api/productos/${m.id}`, { estado: 'INACTIVO' })).status, 409)

      // Si el producto que lo usa se inactiva, el intermedio ya se puede inactivar
      await api.patch(`/api/productos/${pastel.body.id}/estado`, { estado: 'INACTIVO' })
      assert.equal((await api.patch(`/api/productos/${m.id}/estado`, { estado: 'INACTIVO' })).status, 200)
      // Pero sigue sin poder eliminarse mientras sea componente
      assert.equal((await api.delete(`/api/productos/${m.id}`)).status, 409)
      await api.delete(`/api/productos/${pastel.body.id}`)
      assert.equal((await api.delete(`/api/productos/${m.id}`)).status, 204)
    })

    test('Editar sin enviar la receta la conserva; enviarla la reemplaza', async () => {
      const m = await masa('Masa editable')
      const sinReceta = await api.put(`/api/productos/${m.id}`, { stockMinimo: 3 })
      assert.equal(sinReceta.status, 200)
      assert.equal(sinReceta.body.receta.length, 1)
      const nueva = await api.put(`/api/productos/${m.id}`, {
        receta: [{ origen: 'INSUMO', idComponente: huevos.id, cantidad: 3, unidad: 'und' }],
      })
      assert.equal(nueva.status, 200)
      assert.deepEqual(nueva.body.receta.map((l) => [l.idComponente, l.cantidad]), [[huevos.id, 3]])
    })

    test('Estado calculado: Agotado, Stock bajo y Activo; se puede filtrar', async () => {
      const bajo = (await crearProd({ nombre: n('Pocas tortas'), precio: 1000, stockMinimo: 5 })).body
      const justo = (await crearProd({ nombre: n('Justo el mínimo'), precio: 1000, stockMinimo: 5 })).body
      const bien = (await crearProd({ nombre: n('Suficiente'), precio: 1000, stockMinimo: 5 })).body
      await ponerStock(bajo.id, 3)
      await ponerStock(justo.id, 5)
      await ponerStock(bien.id, 6)
      assert.equal((await api.get(`/api/productos/${bajo.id}`)).body.estado, 'STOCK_BAJO')
      assert.equal((await api.get(`/api/productos/${justo.id}`)).body.estado, 'STOCK_BAJO')
      assert.equal((await api.get(`/api/productos/${bien.id}`)).body.estado, 'ACTIVO')

      const filtro = await api.get(`/api/productos?estado=STOCK_BAJO&limite=50&buscar=${sufijo}`)
      assert.equal(filtro.status, 200)
      const nombres = filtro.body.items.map((p) => p.nombre)
      assert.ok(nombres.includes(bajo.nombre) && nombres.includes(justo.nombre) && !nombres.includes(bien.nombre))
      assert.ok(filtro.body.items.every((p) => p.estado === 'STOCK_BAJO'))
    })

    test('GET /api/productos filtra por tipo, vendible y categoría, y pagina', async () => {
      await masa('Masa filtro')
      const inter = await api.get('/api/productos?tipo=INTERMEDIO&limite=50')
      assert.equal(inter.status, 200)
      assert.ok(inter.body.items.length >= 1)
      assert.ok(inter.body.items.every((p) => p.tipo === 'INTERMEDIO'))
      const noVend = await api.get('/api/productos?esVendible=false&limite=50')
      assert.ok(noVend.body.items.length >= 1)
      assert.ok(noVend.body.items.every((p) => p.esVendible === false))
      const porCategoria = await api.get(`/api/productos?idCategoria=${categoria.id}&limite=50`)
      assert.ok(porCategoria.body.items.every((p) => p.idCategoria === categoria.id))

      const pagina = await api.get('/api/productos?limite=2&pagina=1')
      assert.equal(pagina.body.items.length, 2)
      assert.equal(pagina.body.pagina, 1)
      assert.equal(pagina.body.totalPaginas, Math.ceil(pagina.body.total / 2))
    })

    test('La búsqueda encuentra por nombre (sin mayúsculas) y por id', async () => {
      const p = (await crearProd({ nombre: n('Galleta Buscable'), precio: 1000 })).body
      const porNombre = await api.get(`/api/productos?buscar=${encodeURIComponent(`galleta buscable ${sufijo}`)}`)
      assert.ok(porNombre.body.items.some((x) => x.id === p.id))
      const porId = await api.get(`/api/productos?buscar=${p.id}`)
      assert.ok(porId.body.items.some((x) => x.id === p.id))
      const comodin = await api.get('/api/productos?buscar=%25')
      assert.equal(comodin.status, 200)
    })

    test('Producción: tiempo obligatorio si se fabrica; reventa sin tiempo', async () => {
      assert.equal((await crearProd({ nombre: n('Sin tiempo'), precio: 1000, tiempoProduccion: undefined })).status, 400)
      const reventa = await crearProd({ nombre: n('Gaseosa'), precio: 3000, requiereProduccion: false, tiempoProduccion: 10 })
      assert.equal(reventa.status, 201)
      assert.equal(reventa.body.requiereProduccion, false)
      assert.equal(reventa.body.tiempoProduccion, null)
    })

    test('Producción automática: exige franjas válidas y que el producto se fabrique', async () => {
      assert.equal((await crearProd({ nombre: n('Auto sin franja'), precio: 1000, produccionAutomatica: true })).status, 400)
      assert.equal((await crearProd({
        nombre: n('Auto franja mala'), precio: 1000, produccionAutomatica: true, horariosProduccion: ['Madrugada'],
      })).status, 400)
      assert.equal((await crearProd({
        nombre: n('Auto reventa'), precio: 1000, requiereProduccion: false, produccionAutomatica: true, horariosProduccion: ['Tarde'],
      })).status, 400)
      const ok = await crearProd({
        nombre: n('Buñuelo de la tarde'), precio: 1000, produccionAutomatica: true, horariosProduccion: ['Noche', 'Mañana'],
      })
      assert.equal(ok.status, 201)
      // Ordenadas por hora
      assert.deepEqual(ok.body.horariosProduccion, ['Mañana', 'Noche'])
    })

    test('Unidad de medida: solo kg, L o und', async () => {
      assert.equal((await crearProd({ nombre: n('Unidad mala'), precio: 1000, unidadMedida: 'g' })).status, 400)
      const ok = await crearProd({ nombre: n('Jugo natural'), precio: 1000, unidadMedida: 'L' })
      assert.equal(ok.status, 201)
      assert.equal(ok.body.unidadMedida, 'L')
    })

    test('PUT actualiza los datos de producción y las franjas', async () => {
      const p = (await crearProd({ nombre: n('Pan editable'), precio: 1000 })).body
      const auto = await api.put(`/api/productos/${p.id}`, {
        unidadMedida: 'kg', tiempoProduccion: 12, produccionAutomatica: true, horariosProduccion: ['Tarde', 'Noche'],
      })
      assert.equal(auto.status, 200)
      assert.equal(auto.body.unidadMedida, 'kg')
      assert.equal(auto.body.tiempoProduccion, 12)
      assert.deepEqual(auto.body.horariosProduccion, ['Tarde', 'Noche'])
      const reventa = await api.put(`/api/productos/${p.id}`, { requiereProduccion: false, produccionAutomatica: false })
      assert.equal(reventa.status, 200)
      assert.equal(reventa.body.tiempoProduccion, null)
      assert.deepEqual(reventa.body.horariosProduccion, [])
    })
  })
}

pruebas('Productos en memoria', contenedorMemoria)

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
const sinBase = URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL'
pruebas('Productos en PostgreSQL', () => contenedorPostgres(conDb()), { skip: sinBase })

describe('Productos en PostgreSQL: todo o nada', { skip: sinBase }, () => {
  test('Si una línea de la ficha falla no queda el producto', async () => {
    const repo = new ProductoRepositoryPostgres({ db: conDb() })
    const { rows: [cat] } = await db.consulta(`SELECT id_categoria FROM tb_categorias WHERE tipo = 'producto' LIMIT 1`)
    const nombre = `Rollback ${sufijo}`
    const producto = new Producto({
      nombre, idCategoria: cat.id_categoria, tipo: 'INTERMEDIO', esVendible: false, tiempoProduccion: 5,
      receta: [{ origen: 'INSUMO', idComponente: 999999, cantidad: 10, unidad: 'g' }],
    })
    await assert.rejects(repo.guardar(producto))
    const { rows } = await db.consulta('SELECT count(*) AS n FROM tb_producto WHERE nombre = $1', [nombre])
    assert.equal(rows[0].n, 0)
  })

  test('Los productos de la semilla se leen con su ficha y su categoría', async () => {
    const repo = new ProductoRepositoryPostgres({ db: conDb() })
    const { datos, total } = await repo.buscarConFiltros({ tipo: 'TERMINADO', pagina: 1, limite: 5 })
    assert.ok(total > 0)
    assert.ok(datos.every((p) => p.categoria && p.tipo === 'TERMINADO'))
  })
})

// En la base de pruebas se borra lo creado (primero los que usan componentes)
test.after(async () => {
  if (!db) return
  const patron = `% ${sufijo}`
  await db.consulta(`DELETE FROM tb_detalle_fichas WHERE id_producto IN (SELECT id_producto FROM tb_producto WHERE nombre LIKE $1)`, [patron])
  await db.consulta(`DELETE FROM tb_producto WHERE nombre LIKE $1`, [patron])
  await db.consulta(`DELETE FROM tb_insumo WHERE nombre LIKE $1`, [patron])
  await db.consulta(`DELETE FROM tb_categorias WHERE nombre LIKE $1`, [patron])
  await db.cerrar()
})
