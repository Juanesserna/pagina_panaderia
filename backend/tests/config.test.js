import './setupEnv.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { leerConfig } from '../src/main/config.js'

const SECRETO = 'y'.repeat(40)
const URL_BD = 'postgresql://app@db.example.com:5432/alhorno'

test('Desarrollo sin .env: arranca en memoria con valores por defecto', () => {
  const c = leerConfig({})
  assert.equal(c.NODE_ENV, 'development')
  assert.equal(c.DATABASE_URL, undefined)
  assert.equal(c.DATABASE_SSL, 'off')
  assert.ok(c.JWT_SECRET.length >= 32)
})

test('Una variable vacía cuenta como no definida (DATABASE_URL= → memoria)', () => {
  assert.equal(leerConfig({ DATABASE_URL: '' }).DATABASE_URL, undefined)
})

test('Producción sin base, con el JWT de desarrollo y sin cifrado → no arranca y dice qué falta', () => {
  assert.throws(() => leerConfig({ NODE_ENV: 'production' }), (err) => {
    assert.match(err.message, /DATABASE_URL/)
    assert.match(err.message, /JWT_SECRET/)
    assert.match(err.message, /DATABASE_SSL/)
    assert.match(err.message, /SUPABASE_URL/)
    return true
  })
})

test('Producción completa → arranca', () => {
  const c = leerConfig({
    NODE_ENV: 'production', DATABASE_URL: URL_BD, JWT_SECRET: SECRETO, DATABASE_SSL: 'require',
    SUPABASE_URL: 'https://proyecto.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'llave-de-servicio-de-prueba-123',
  })
  assert.equal(c.DATABASE_URL, URL_BD)
  assert.equal(c.JWT_SECRET, SECRETO)
})

test('DATABASE_URL que no es una URL → error claro', () => {
  assert.throws(() => leerConfig({ DATABASE_URL: 'mi base' }), /DATABASE_URL/)
})
