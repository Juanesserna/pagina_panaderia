// Pruebas contra una base PostgreSQL real.
// Se saltan si no hay TEST_DATABASE_URL. Para correrlas (PowerShell):
//   npm run db:reset
//   $env:TEST_DATABASE_URL = "postgresql://postgres@localhost:5432/alhorno_dev"; npm test
// Solo crean y borran tablas de prueba: no tocan los datos de la panadería.
import './setupEnv.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { leerConfig } from '../src/main/config.js'
import { buildContainer } from '../src/main/container.js'
import { createApp } from '../src/main/app.js'

const URL_PRUEBAS = process.env.TEST_DATABASE_URL
const sinBase = URL_PRUEBAS ? false : 'sin TEST_DATABASE_URL'

let db
test.before(() => {
  if (URL_PRUEBAS) db = crearDb(crearPool(leerConfig({ DATABASE_URL: URL_PRUEBAS })))
})
test.after(() => db?.cerrar())

const existeTabla = async (nombre) =>
  (await db.consulta('SELECT to_regclass($1) AS t', [nombre])).rows[0].t !== null

test('Sin DATABASE_URL no hay pool: el backend trabaja en memoria', () => {
  assert.equal(crearDb(crearPool(leerConfig({}))), null)
})

test('/health/db sin base → 503 "sin_base"', async () => {
  const r = await request(await createApp(await buildContainer({ db: null }))).get('/health/db')
  assert.equal(r.status, 503)
  assert.equal(r.body.status, 'sin_base')
})

test('La base responde y trae los datos de los scripts', { skip: sinBase }, async () => {
  assert.equal(await db.verificar(), true)
  const { rows } = await db.consulta('SELECT count(*) AS n FROM tb_permisos')
  assert.equal(rows[0].n, 89) // BIGINT llega como número
})

test('conTransaccion confirma cuando todo sale bien', { skip: sinBase }, async () => {
  const tabla = `prueba_tx_ok_${process.pid}`
  try {
    const devuelto = await db.conTransaccion(async (tx) => {
      await tx.query(`CREATE TABLE ${tabla} (x int)`)
      await tx.query(`INSERT INTO ${tabla} VALUES (1), (2)`)
      return 'listo'
    })
    assert.equal(devuelto, 'listo')
    assert.equal((await db.consulta(`SELECT count(*) AS n FROM ${tabla}`)).rows[0].n, 2)
  } finally {
    await db.consulta(`DROP TABLE IF EXISTS ${tabla}`)
  }
})

test('conTransaccion deshace todo si algo falla a mitad de camino', { skip: sinBase }, async () => {
  const tabla = `prueba_tx_falla_${process.pid}`
  await assert.rejects(
    db.conTransaccion(async (tx) => {
      await tx.query(`CREATE TABLE ${tabla} (x int)`)
      await tx.query(`INSERT INTO ${tabla} VALUES (1)`)
      throw new Error('falla a propósito')
    }),
    /falla a propósito/
  )
  assert.equal(await existeTabla(tabla), false)
})

test('Un error de SQL dentro de la transacción también la deshace y libera la conexión', { skip: sinBase }, async () => {
  const tabla = `prueba_tx_sql_${process.pid}`
  await assert.rejects(
    db.conTransaccion(async (tx) => {
      await tx.query(`CREATE TABLE ${tabla} (x int)`)
      await tx.query('SELECT columna_que_no_existe FROM tb_permisos')
    }),
    /columna_que_no_existe/
  )
  assert.equal(await existeTabla(tabla), false)
  assert.equal(db.pool.waitingCount, 0)
  assert.equal(db.pool.totalCount, db.pool.idleCount) // ninguna conexión quedó tomada
})

test('/health/db con base → 200 "ok"', { skip: sinBase }, async () => {
  const r = await request(await createApp(await buildContainer({ db }))).get('/health/db')
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { status: 'ok' })
})

test('/health/db con la base caída → 503 sin detalles internos', { skip: sinBase }, async () => {
  const caida = crearDb(crearPool(leerConfig({ DATABASE_URL: 'postgresql://nadie@localhost:1/no_existe' })))
  try {
    const r = await request(await createApp(await buildContainer({ db: caida }))).get('/health/db')
    assert.equal(r.status, 503)
    assert.deepEqual(r.body, { status: 'error' })
  } finally {
    await caida.cerrar()
  }
})
