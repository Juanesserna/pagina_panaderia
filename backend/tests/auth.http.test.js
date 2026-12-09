// Login, sesión y permisos (fase 4.9a). Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
import './setupEnv.js'
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { createApp } from '../src/main/app.js'
import { buildContainer } from '../src/main/container.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { sufijoDePersona } from './nombres.js'
import { PASSWORD_PRUEBA, borrarCuentas, crearCuenta, emailDe, sesionDe } from './cuentas.js'

const sufijo = String(Date.now()).slice(-7)
const persona = sufijoDePersona(sufijo)
const NUEVA = 'Otra-Clave-Segura-2026#'

// token firmado a mano con los mismos parámetros que JwtTokenService
const firmarToken = (sub, extra = {}) =>
  jwt.sign({ nombre: 'Test', rol: 'Gerente' }, process.env.JWT_SECRET, {
    algorithm: 'HS256', subject: String(sub), issuer: 'al-horno', audience: 'al-horno-web', expiresIn: '5m', ...extra,
  })

const loginAdmin = (app) =>
  request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD })

function pruebas(nombre, overrides, { skip } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let container
    let reloj = Date.now()
    let admin
    let vendedor
    let panadero
    let cliente

    test.before(async () => {
      container = await buildContainer({ ...overrides(), relojSesion: () => reloj })
      app = await createApp(container)
      admin = { Authorization: `Bearer ${(await loginAdmin(app)).body.token}` }
      vendedor = await sesionDe(app, container, 'Vendedor', persona, sufijo)
      panadero = await sesionDe(app, container, 'Panadero', persona, sufijo)
      cliente = await sesionDe(app, container, 'Cliente', persona, sufijo)
    })

    // --- Token ---------------------------------------------------------------------------
    test('Sin token → 401', async () => {
      assert.equal((await request(app).get('/api/ventas')).status, 401)
    })

    test('Token con alg:none → 401', async () => {
      const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
      const falso = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '1', rol: 'Gerente' })}.`
      assert.equal((await request(app).get('/api/ventas').set('Authorization', `Bearer ${falso}`)).status, 401)
    })

    test('Token expirado → TOKEN_EXPIRED', async () => {
      const r = await request(app).get('/api/ventas').set('Authorization', `Bearer ${firmarToken(1, { expiresIn: -10 })}`)
      assert.equal(r.status, 401)
      assert.equal(r.body.code, 'TOKEN_EXPIRED')
    })

    test('Token válido de una cuenta que no existe → 401 SESION_INVALIDA', async () => {
      const r = await request(app).get('/api/ventas').set('Authorization', `Bearer ${firmarToken(987654)}`)
      assert.equal(r.status, 401)
      assert.equal(r.body.code, 'SESION_INVALIDA')
    })

    // --- Login ---------------------------------------------------------------------------
    test('Login correcto (el correo no distingue mayúsculas) devuelve token, rol y 8 horas', async () => {
      const r = await request(app).post('/api/auth/login')
        .send({ email: ` ${emailDe('Vendedor', sufijo).toUpperCase()} `, password: PASSWORD_PRUEBA })
      assert.equal(r.status, 200)
      assert.equal(r.body.usuario.rol, 'Vendedor')
      assert.equal(r.body.usuario.nombre, `Vendedor ${persona}`)
      const { iat, exp } = jwt.decode(r.body.token)
      assert.equal(exp - iat, 8 * 3600)
    })

    test('Contraseña incorrecta y correo inexistente → el mismo 401', async () => {
      const mala = await request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: 'incorrecta' })
      const nadie = await request(app).post('/api/auth/login').send({ email: `nadie.${sufijo}@test.local`, password: 'loquesea' })
      assert.equal(mala.status, 401)
      assert.equal(nadie.status, 401)
      assert.equal(mala.body.message, nadie.body.message)
      assert.equal(mala.body.code, 'AUTH_ERROR')
    })

    test('Cuenta desactivada: no inicia sesión y su token deja de servir (al vencer el minuto de la sesión)', async () => {
      const cuenta = await crearCuenta(container, 'Panadero', persona, sufijo)
      await container.usuarioRepository.cambiarEstado(cuenta.id, false)
      try {
        const login = await request(app).post('/api/auth/login').send({ email: emailDe('Panadero', sufijo), password: PASSWORD_PRUEBA })
        assert.equal(login.status, 401)
        assert.equal(login.body.code, 'CUENTA_INACTIVA')

        reloj += 61_000
        const r = await request(app).get('/api/produccion/ordenes').set(panadero)
        assert.equal(r.status, 401)
        assert.equal(r.body.code, 'SESION_INVALIDA')
      } finally {
        await container.usuarioRepository.cambiarEstado(cuenta.id, true)
        reloj += 61_000
      }
      assert.equal((await request(app).get('/api/produccion/ordenes').set(panadero)).status, 200)
    })

    // --- Permisos ------------------------------------------------------------------------
    test('Gerente: entra a todo', async () => {
      for (const url of ['/api/ventas', '/api/pedidos', '/api/empleados', '/api/clientes/listado', '/api/compras', '/api/produccion/ordenes']) {
        assert.equal((await request(app).get(url).set(admin)).status, 200, url)
      }
    })

    test('Vendedor: consulta, vende y crea clientes; no gestiona empleados, catálogos ni pedidos', async () => {
      for (const url of ['/api/ventas', '/api/ventas/catalogo', '/api/pedidos', '/api/productos', '/api/insumos', '/api/categorias', '/api/clientes/listado']) {
        assert.equal((await request(app).get(url).set(vendedor)).status, 200, url)
      }
      assert.equal((await request(app).get('/api/empleados').set(vendedor)).status, 403)
      assert.equal((await request(app).get('/api/pedidos/catalogo').set(vendedor)).status, 403)
      assert.equal((await request(app).post('/api/categorias').set(vendedor).send({ nombre: 'X', tipo: 'insumo' })).status, 403)
      assert.equal((await request(app).delete('/api/productos/1').set(vendedor)).status, 403)
    })

    test('Panadero: solo Producción (y lo que piden las notificaciones)', async () => {
      assert.equal((await request(app).get('/api/produccion/ordenes').set(panadero)).status, 200)
      assert.equal((await request(app).get('/api/produccion/catalogo').set(panadero)).status, 200)
      assert.equal((await request(app).get('/api/insumos').set(panadero)).status, 200)
      for (const url of ['/api/ventas', '/api/pedidos', '/api/clientes/listado', '/api/compras', '/api/empleados']) {
        assert.equal((await request(app).get(url).set(panadero)).status, 403, url)
      }
      assert.equal((await request(app).post('/api/produccion/ordenes').set(panadero).send({ items: [] })).status, 403)
    })

    test('Cliente: nada del panel', async () => {
      for (const url of ['/api/productos', '/api/ventas', '/api/produccion/ordenes', '/api/categorias']) {
        assert.equal((await request(app).get(url).set(cliente)).status, 403, url)
      }
      const r = await request(app).patch('/api/ventas/1/estado').set(cliente).send({ estado: 'cancelado' })
      assert.equal(r.status, 403)
      assert.equal(r.body.code, 'FORBIDDEN')
    })

    // --- Mi perfil -----------------------------------------------------------------------
    test('GET /auth/me: perfil con permisos del rol', async () => {
      const r = await request(app).get('/api/auth/me').set(vendedor)
      assert.equal(r.status, 200)
      assert.equal(r.body.rol, 'Vendedor')
      assert.equal(r.body.tipoPerfil, 'Empleado')
      assert.equal(r.body.telefono, '3001234567')
      assert.ok(r.body.permisos.Ventas.includes('Crear venta'))
      assert.ok(!r.body.permisos.Ventas.includes('Anular venta'))
      assert.equal(r.body.permisos.Empleados, undefined)
      assert.equal(r.body.passwordHash, undefined)
    })

    test('PUT /auth/me: cambia el celular; valida y rechaza campos protegidos', async () => {
      const ok = await request(app).put('/api/auth/me').set(panadero).send({ telefono: '310 555 1234' })
      assert.equal(ok.status, 200)
      assert.equal(ok.body.telefono, '3105551234')

      const malo = await request(app).put('/api/auth/me').set(panadero).send({ telefono: '6045551234' })
      assert.equal(malo.status, 400)
      assert.equal(malo.body.details.campo, 'telefono')

      const igual = await request(app).put('/api/auth/me').set(panadero).send({ telefono: '3105551234' })
      assert.equal(igual.status, 400)

      const correo = await request(app).put('/api/auth/me').set(panadero).send({ email: process.env.SEED_ADMIN_EMAIL })
      assert.equal(correo.status, 409)
      assert.equal(correo.body.details.campo, 'email')

      assert.equal((await request(app).put('/api/auth/me').set(panadero).send({ rol: 'Gerente' })).status, 400)
    })

    test('PUT /auth/me/password: pide la actual, exige los requisitos y cambia la contraseña', async () => {
      const mala = await request(app).put('/api/auth/me/password').set(cliente).send({ actual: 'no-es', nueva: NUEVA })
      assert.equal(mala.status, 400)
      assert.equal(mala.body.details.campo, 'actual')

      const debil = await request(app).put('/api/auth/me/password').set(cliente).send({ actual: PASSWORD_PRUEBA, nueva: 'corta' })
      assert.equal(debil.status, 400)
      assert.equal(debil.body.details.campo, 'nueva')

      const misma = await request(app).put('/api/auth/me/password').set(cliente).send({ actual: PASSWORD_PRUEBA, nueva: PASSWORD_PRUEBA })
      assert.equal(misma.status, 400)

      assert.equal((await request(app).put('/api/auth/me/password').set(cliente).send({ actual: PASSWORD_PRUEBA, nueva: NUEVA })).status, 204)
      const email = emailDe('Cliente', sufijo)
      assert.equal((await request(app).post('/api/auth/login').send({ email, password: PASSWORD_PRUEBA })).status, 401)
      assert.equal((await request(app).post('/api/auth/login').send({ email, password: NUEVA })).status, 200)
    })

    // --- Crear Gerente (npm run crear-gerente) --------------------------------------------
    test('crearGerente: crea empleado y cuenta; valida datos, contraseña y correo repetido', async () => {
      const datos = {
        nombre: `gerente nuevo ${persona}`, tipoDocumento: 'CC', numeroDocumento: `8${sufijo}`,
        telefono: '3009998877', email: `Gerente.Nuevo.${sufijo}@test.local`, password: NUEVA,
      }
      await assert.rejects(container.auth.crearGerente({ ...datos, password: 'debil' }), { code: 'VALIDATION_ERROR' })
      await assert.rejects(container.auth.crearGerente({ ...datos, telefono: '123' }), { code: 'VALIDATION_ERROR' })
      await container.auth.crearGerente(datos)

      const login = await request(app).post('/api/auth/login').send({ email: datos.email.toLowerCase(), password: NUEVA })
      assert.equal(login.status, 200)
      assert.equal(login.body.usuario.rol, 'Gerente')
      assert.equal(login.body.usuario.nombre, `Gerente Nuevo ${persona}`)

      await assert.rejects(container.auth.crearGerente({ ...datos, numeroDocumento: `7${sufijo}` }), { code: 'CONFLICTO' })
    })

    // --- Validación de entradas -----------------------------------------------------------
    test('cantidad: "abc" → 400', async () => {
      const r = await request(app).post('/api/ventas').set(admin).send({ metodo: 'efectivo', items: [{ idProducto: 1, cantidad: 'abc' }] })
      assert.equal(r.status, 400)
      assert.equal(r.body.code, 'VALIDATION_ERROR')
    })

    test('?buscar[]=x → 400, no 500', async () => {
      assert.equal((await request(app).get('/api/clientes?buscar[]=x').set(admin)).status, 400)
    })

    test('limite=99999 → 400', async () => {
      assert.equal((await request(app).get('/api/clientes?limite=99999').set(admin)).status, 400)
    })
  })
}

pruebas('Login y permisos en memoria', () => ({ db: null }))

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => {
  db ??= crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
  return db
}
pruebas('Login y permisos en PostgreSQL', () => ({ db: conDb() }), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

test.after(async () => {
  if (!db) return
  await borrarCuentas(db, persona)
  await db.cerrar()
})
