// npm run db:reset
// Borra y vuelve a crear la base LOCAL de desarrollo con los scripts de backend/database
// (01, 02, 03... en orden). Así todo el equipo trabaja con la misma base.
//
// Usa DATABASE_URL de backend/.env, o la URL que se le pase: npm run db:reset -- postgresql://...
// Por seguridad SOLO funciona con una base en este computador (localhost): nunca toca Supabase.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { config } from '../src/main/config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CARPETA_SCRIPTS = path.resolve(__dirname, '../database')
const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

function salir(mensaje) {
  console.error(`❌ ${mensaje}`)
  process.exit(1)
}

const url = process.argv[2] ?? config.DATABASE_URL
if (!url) salir('Falta DATABASE_URL en backend/.env (mira backend/.env.example)')

const destino = new URL(url)
const nombreBase = decodeURIComponent(destino.pathname.slice(1))
if (!HOSTS_LOCALES.has(destino.hostname)) {
  salir(`db:reset solo trabaja con una base local y DATABASE_URL apunta a "${destino.hostname}".`)
}
if (!/^[a-z_][a-z0-9_]*$/.test(nombreBase) || nombreBase === 'postgres') {
  salir(`Nombre de base no válido para reiniciar: "${nombreBase}" (usa algo como alhorno_dev)`)
}

const scripts = fs
  .readdirSync(CARPETA_SCRIPTS)
  .filter((archivo) => /^\d{2}_.+\.sql$/.test(archivo))
  .sort()

// 1) Borrar y crear la base, conectados a la base "postgres" del mismo servidor
const urlAdmin = new URL(url)
urlAdmin.pathname = '/postgres'
const admin = new pg.Client({ connectionString: urlAdmin.toString() })
try {
  await admin.connect()
  await admin.query(`DROP DATABASE IF EXISTS ${nombreBase} WITH (FORCE)`)
  await admin.query(`CREATE DATABASE ${nombreBase} ENCODING 'UTF8' TEMPLATE template0`)
  console.log(`🗑️  Base ${nombreBase} creada desde cero`)
} catch (err) {
  salir(`No se pudo crear la base: ${err.message}`)
} finally {
  await admin.end().catch(() => {})
}

// 2) Correr los scripts en orden; si uno falla, se detiene y dice cuál
const cliente = new pg.Client({ connectionString: url })
await cliente.connect()
await cliente.query("SET client_encoding = 'UTF8'")
cliente.on('notice', () => {}) // los NOTICE de "IF EXISTS ... skipping" no aportan
try {
  for (const archivo of scripts) {
    const sql = fs.readFileSync(path.join(CARPETA_SCRIPTS, archivo), 'utf8')
    try {
      await cliente.query(sql)
      console.log(`✅ ${archivo}`)
    } catch (err) {
      await cliente.query('ROLLBACK').catch(() => {})
      salir(`${archivo}: ${err.message}`)
    }
  }
  const { rows } = await cliente.query(
    `SELECT (SELECT count(*) FROM tb_permisos) AS permisos,
            (SELECT count(*) FROM tb_producto) AS productos,
            (SELECT count(*) FROM tb_insumo)   AS insumos`
  )
  console.log(`🎉 Lista: ${rows[0].permisos} permisos · ${rows[0].productos} productos · ${rows[0].insumos} insumos`)
} finally {
  await cliente.end()
}
