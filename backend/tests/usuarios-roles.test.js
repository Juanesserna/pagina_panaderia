// Usuarios, roles, invitaciones y recuperación de contraseña (fase 4.9b). Las mismas pruebas corren:
//   · en memoria (siempre)
//   · contra PostgreSQL si hay TEST_DATABASE_URL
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
const CLAVE = 'Clave-Invitada-2026!'
const tokenDe = (enlace) => new URL(enlace).searchParams.get('token')

// Correo de prueba: guarda lo "enviado" para leer enlaces y códigos
function correoDePrueba() {
  const enviados = []
  return { enviados, porCorreo: false, async enviar(m) { enviados.push(m); return false } }
}

function pruebas(nombre, overrides, { skip, memoria = false } = {}) {
  describe(nombre, { skip }, () => {
    let app
    let como
    let correo
    let idsRol
    let reloj = Date.now()

    test.before(async () => {
      correo = correoDePrueba()
      // Muchos intentos fallidos a propósito: sin el límite de 10 por IP
      const container = await buildContainer({ ...overrides(), correo, relojSesion: () => reloj, limiteIntentos: 1000 })
      app = await createApp(container)
      const sesiones = {
        admin: await sesionDe(app, container, 'Gerente', persona, sufijo),
        vendedor: await sesionDe(app, container, 'Vendedor', persona, sufijo),
      }
      como = (quien) => {
        const auth = typeof quien === 'string' ? sesiones[quien] : quien
        return {
          get: (url) => request(app).get(url).set(auth),
          post: (url, body) => request(app).post(url).set(auth).send(body),
          put: (url, body) => request(app).put(url).set(auth).send(body),
          patch: (url, body) => request(app).patch(url).set(auth).send(body),
          delete: (url) => request(app).delete(url).set(auth),
        }
      }
      const roles = (await como('admin').get('/api/roles')).body
      idsRol = Object.fromEntries(roles.map((r) => [r.nombre, r.id]))
    })

    const NOMBRES = ['Cero', 'Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete']
    const nuevoEmpleado = async (n) => (await como('admin').post('/api/empleados', {
      nombre: `Empleado ${NOMBRES[n]} ${persona}`, tipoDocumento: 'CC', numeroDocumento: `7${sufijo}${n}`, telefono: '3001234567',
    })).body

    // Crea la cuenta, acepta la invitación e inicia sesión → cabecera de esa cuenta
    async function cuentaActiva(n, idRol) {
      const emp = await nuevoEmpleado(n)
      const r = await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: `inv${n}.${sufijo}@test.local`, idRol })
      assert.equal(r.status, 201, r.body.message)
      assert.equal((await request(app).post('/api/auth/invitacion/aceptar').send({ token: tokenDe(r.body.enlace), password: CLAVE })).status, 204)
      const login = await request(app).post('/api/auth/login').send({ email: `inv${n}.${sufijo}@test.local`, password: CLAVE })
      assert.equal(login.status, 200)
      return { usuario: r.body.usuario, auth: { Authorization: `Bearer ${login.body.token}` } }
    }

    test('Sin permiso: el Vendedor no ve usuarios ni roles', async () => {
      assert.equal((await como('vendedor').get('/api/usuarios')).status, 403)
      assert.equal((await como('vendedor').get('/api/roles')).status, 403)
    })

    test('Roles: los del sistema con sus permisos; el catálogo completo', async () => {
      const roles = (await como('admin').get('/api/roles')).body
      const gerente = roles.find((r) => r.nombre === 'Gerente')
      assert.equal(gerente.sistema, true)
      assert.ok(gerente.permisos.Usuarios.includes('Crear'))
      assert.equal(gerente.permisos['Mis pedidos'], undefined)
      const catalogo = (await como('admin').get('/api/roles/permisos')).body
      assert.equal(Object.values(catalogo).flat().length, 89)
    })

    test('Roles: validaciones al crear', async () => {
      const crear = (body) => como('admin').post('/api/roles', body)
      assert.equal((await crear({ nombre: '  ', permisos: { Productos: ['Buscar'] } })).body.details.campo, 'nombre')
      assert.equal((await crear({ nombre: 'gerente', permisos: { Productos: ['Buscar'] } })).status, 409)
      assert.equal((await crear({ nombre: `Sin permisos ${sufijo}`, permisos: {} })).body.details.campo, 'permisos')
      assert.equal((await crear({ nombre: `Raro ${sufijo}`, permisos: { Productos: ['Volar'] } })).status, 400)
      assert.equal((await crear({ nombre: `Cliente2 ${sufijo}`, permisos: { 'Mis pedidos': ['Buscar'] } })).status, 400)
    })

    test('Roles del sistema: no cambian de nombre, no se desactivan ni eliminan; el Gerente no cambia permisos', async () => {
      assert.equal((await como('admin').put(`/api/roles/${idsRol.Vendedor}`, { nombre: 'Cajero' })).status, 409)
      assert.equal((await como('admin').patch(`/api/roles/${idsRol.Panadero}/estado`, { activo: false })).status, 409)
      assert.equal((await como('admin').delete(`/api/roles/${idsRol.Panadero}`)).status, 409)
      assert.equal((await como('admin').put(`/api/roles/${idsRol.Gerente}`, { permisos: { Productos: ['Buscar'] } })).status, 409)
    })

    test('Invitación: cuenta pendiente, enlace de un solo uso y contraseña con las reglas', async () => {
      const emp = await nuevoEmpleado(1)
      assert.ok((await como('admin').get('/api/usuarios/empleados-disponibles')).body.some((e) => e.id === emp.id))
      assert.equal((await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: 'malo', idRol: idsRol.Panadero })).body.details.campo, 'email')
      assert.equal((await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: `x.${sufijo}@test.local`, idRol: idsRol.Cliente })).body.details.campo, 'idRol')

      const email = `panadero.inv.${sufijo}@test.local`
      const r = await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email, idRol: idsRol.Panadero })
      assert.equal(r.status, 201)
      assert.equal(r.body.usuario.estado, 'Pendiente')
      assert.equal(r.body.usuario.nombre, emp.nombre)
      assert.equal(correo.enviados.at(-1).para, email)
      assert.ok(correo.enviados.at(-1).texto.includes(r.body.enlace))
      assert.equal((await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: `y.${sufijo}@test.local`, idRol: idsRol.Panadero })).status, 409)
      assert.ok(!(await como('admin').get('/api/usuarios/empleados-disponibles')).body.some((e) => e.id === emp.id))

      // Pendiente: no entra ni se puede activar a mano
      assert.equal((await request(app).post('/api/auth/login').send({ email, password: CLAVE })).status, 401)
      assert.equal((await como('admin').patch(`/api/usuarios/${r.body.usuario.id}/estado`, { activo: true })).status, 409)

      // Reenviar anula el enlace anterior
      const reenvio = await como('admin').post(`/api/usuarios/${r.body.usuario.id}/invitacion`)
      assert.equal(reenvio.status, 200)
      assert.equal((await request(app).post('/api/auth/invitacion/verificar').send({ token: tokenDe(r.body.enlace) })).status, 400)
      const token = tokenDe(reenvio.body.enlace)
      const v = await request(app).post('/api/auth/invitacion/verificar').send({ token })
      assert.deepEqual(v.body, { nombre: emp.nombre, email })

      assert.equal((await request(app).post('/api/auth/invitacion/aceptar').send({ token, password: 'corta' })).body.details.campo, 'password')
      assert.equal((await request(app).post('/api/auth/invitacion/aceptar').send({ token, password: CLAVE })).status, 204)
      assert.equal((await request(app).post('/api/auth/invitacion/aceptar').send({ token, password: CLAVE })).status, 400)
      const login = await request(app).post('/api/auth/login').send({ email, password: CLAVE })
      assert.equal(login.status, 200)
      assert.equal(login.body.usuario.rol, 'Panadero')
      assert.equal((await como('admin').post(`/api/usuarios/${r.body.usuario.id}/invitacion`)).status, 409)
      const lista = (await como('admin').get('/api/usuarios')).body
      assert.equal(lista.find((u) => u.id === r.body.usuario.id).estado, 'Activo')
    })

    test('Invitación vencida → 400', async () => {
      const emp = await nuevoEmpleado(2)
      const r = await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: `vence.${sufijo}@test.local`, idRol: idsRol.Vendedor })
      reloj += 49 * 3600_000
      try {
        assert.equal((await request(app).post('/api/auth/invitacion/verificar').send({ token: tokenDe(r.body.enlace) })).status, 400)
      } finally {
        reloj -= 49 * 3600_000
      }
    })

    test('Un rol nuevo: sus permisos aplican al instante; no se elimina ni desactiva con usuarios', async () => {
      const rol = await como('admin').post('/api/roles', { nombre: `Bodega ${sufijo}`, permisos: { Productos: ['Buscar'] } })
      assert.equal(rol.status, 201)
      assert.equal(rol.body.sistema, false)
      const { auth } = await cuentaActiva(3, rol.body.id)
      assert.equal((await como(auth).get('/api/productos')).status, 200)
      assert.equal((await como(auth).get('/api/compras')).status, 403)

      const editado = await como('admin').put(`/api/roles/${rol.body.id}`, { permisos: { Productos: ['Buscar'], Compras: ['Buscar', 'Buscar'] } })
      assert.deepEqual(editado.body.permisos.Compras, ['Buscar'])
      assert.equal((await como(auth).get('/api/compras')).status, 200)

      assert.equal((await como('admin').delete(`/api/roles/${rol.body.id}`)).status, 409)
      assert.equal((await como('admin').patch(`/api/roles/${rol.body.id}/estado`, { activo: false })).status, 409)
    })

    test('Rol sin usuarios: se desactiva (no se asigna) y se elimina', async () => {
      const rol = (await como('admin').post('/api/roles', { nombre: `Temporal ${sufijo}`, permisos: { Compras: ['Buscar'] } })).body
      assert.equal((await como('admin').patch(`/api/roles/${rol.id}/estado`, { activo: false })).status, 200)
      const emp = await nuevoEmpleado(4)
      assert.equal((await como('admin').post('/api/usuarios', { idEmpleado: emp.id, email: `t.${sufijo}@test.local`, idRol: rol.id })).body.details.campo, 'idRol')
      assert.equal((await como('admin').delete(`/api/roles/${rol.id}`)).status, 204)
      assert.equal((await como('admin').get(`/api/roles/${rol.id}`)).status, 404)
    })

    test('Editar y desactivar cuentas: corta el acceso al instante; nadie se desactiva ni se cambia el rol a sí mismo', async () => {
      const { usuario, auth } = await cuentaActiva(5, idsRol.Vendedor)
      const editado = await como('admin').put(`/api/usuarios/${usuario.id}`, { email: `NUEVO.${sufijo}@test.local`, idRol: idsRol.Panadero })
      assert.equal(editado.status, 200)
      assert.equal(editado.body.email, `nuevo.${sufijo}@test.local`)
      assert.equal(editado.body.rol, 'Panadero')
      assert.equal((await como(auth).get('/api/ventas')).status, 403)

      assert.equal((await como('admin').patch(`/api/usuarios/${usuario.id}/estado`, { activo: false })).body.estado, 'Inactivo')
      assert.equal((await como(auth).get('/api/produccion/ordenes')).status, 401)
      assert.equal((await como('admin').patch(`/api/usuarios/${usuario.id}/estado`, { activo: true })).body.estado, 'Activo')

      const yo = (await como('admin').get('/api/auth/me')).body
      assert.equal((await como('admin').patch(`/api/usuarios/${yo.id}/estado`, { activo: false })).status, 409)
      assert.equal((await como('admin').put(`/api/usuarios/${yo.id}`, { idRol: idsRol.Vendedor })).status, 409)
    })

    // En PostgreSQL otras pruebas crean Gerentes a la vez: el conteo solo es fiable en memoria
    test('Siempre queda un Gerente con acceso', { skip: memoria ? false : 'solo en memoria' }, async () => {
      const rol = (await como('admin').post('/api/roles', {
        nombre: `Supervisor ${sufijo}`, permisos: { Usuarios: ['Buscar', 'Editar', 'Cambiar estado'] },
      })).body
      const { auth } = await cuentaActiva(6, rol.id)
      // Hay dos Gerentes (el de la semilla y el de la sesión): se desactiva uno y el otro queda protegido
      const yo = (await como('admin').get('/api/auth/me')).body
      const gerentes = (await como(auth).get('/api/usuarios')).body.filter((u) => u.rol === 'Gerente' && u.estado === 'Activo')
      assert.equal(gerentes.length, 2)
      const otro = gerentes.find((g) => g.id !== yo.id)
      assert.equal((await como(auth).patch(`/api/usuarios/${otro.id}/estado`, { activo: false })).status, 200)
      try {
        assert.equal((await como(auth).patch(`/api/usuarios/${yo.id}/estado`, { activo: false })).status, 409)
        assert.equal((await como(auth).put(`/api/usuarios/${yo.id}`, { idRol: idsRol.Vendedor })).status, 409)
      } finally {
        await como('admin').patch(`/api/usuarios/${otro.id}/estado`, { activo: true })
      }
    })

    test('Recuperar contraseña: respuesta igual exista o no, código de un uso con 5 intentos', async () => {
      const { usuario } = await cuentaActiva(7, idsRol.Vendedor)
      const email = usuario.email
      const antes = correo.enviados.length
      assert.equal((await request(app).post('/api/auth/recuperar').send({ email: `nadie.${sufijo}@test.local` })).status, 204)
      assert.equal(correo.enviados.length, antes)
      assert.equal((await request(app).post('/api/auth/recuperar').send({ email: email.toUpperCase() })).status, 204)
      const codigo = correo.enviados.at(-1).texto.match(/\b(\d{6})\b/)[1]

      const otro = codigo === '000000' ? '111111' : '000000'
      assert.equal((await request(app).post('/api/auth/recuperar/verificar').send({ email, codigo: otro })).body.details.campo, 'codigo')
      assert.equal((await request(app).post('/api/auth/recuperar/verificar').send({ email, codigo })).status, 204)
      const nueva = 'Otra-Clave-Segura-2026!'
      assert.equal((await request(app).post('/api/auth/recuperar/restablecer').send({ email, codigo, password: 'debil' })).status, 400)
      assert.equal((await request(app).post('/api/auth/recuperar/restablecer').send({ email, codigo, password: nueva })).status, 204)
      assert.equal((await request(app).post('/api/auth/recuperar/restablecer').send({ email, codigo, password: nueva })).status, 400)
      assert.equal((await request(app).post('/api/auth/login').send({ email, password: CLAVE })).status, 401)
      assert.equal((await request(app).post('/api/auth/login').send({ email, password: nueva })).status, 200)

      // 5 intentos fallidos invalidan el código aunque luego se escriba bien
      await request(app).post('/api/auth/recuperar').send({ email })
      const c2 = correo.enviados.at(-1).texto.match(/\b(\d{6})\b/)[1]
      const mal = c2 === '000000' ? '111111' : '000000'
      for (let i = 0; i < 5; i++) await request(app).post('/api/auth/recuperar/verificar').send({ email, codigo: mal })
      assert.equal((await request(app).post('/api/auth/recuperar/verificar').send({ email, codigo: c2 })).status, 400)
    })
  })
}

pruebas('Usuarios y roles en memoria', () => ({ db: null }), { memoria: true })

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
let db
const conDb = () => (db ??= crearDb(crearPool(leerConfig({ ...process.env, DATABASE_URL: URL_PRUEBAS, DATABASE_SSL: 'off', NODE_ENV: 'test' }))))
pruebas('Usuarios y roles en PostgreSQL', () => ({ db: conDb() }), { skip: URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL' })

test.after(async () => {
  if (!db) return
  await borrarCuentas(db, persona)
  await db.consulta('DELETE FROM tb_roles WHERE nombre LIKE $1', [`% ${sufijo}`])
  await db.cerrar()
})
