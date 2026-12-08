// Conexión a PostgreSQL: un solo pool para todo el backend.
// Los repositorios de Postgres reciben `db` (ver container.js) y usan:
//   · db.consulta(sql, params)      → una consulta suelta
//   · db.conTransaccion(async (tx) => { await tx.query(...) })
//       → varias consultas que se guardan todas o ninguna
// Nunca armes SQL concatenando datos del usuario: usa parámetros ($1, $2...).
import fs from 'node:fs'
import pg from 'pg'

// NUMERIC llega como texto por defecto (para no perder precisión); los precios,
// cantidades y totales de la panadería caben sin problema en un número de JS.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (valor) => (valor === null ? null : Number(valor)))
// BIGINT (count(*), sumas de enteros) también llega como número
pg.types.setTypeParser(pg.types.builtins.INT8, (valor) => (valor === null ? null : Number(valor)))

function opcionesSsl({ DATABASE_SSL, DATABASE_SSL_CA }) {
  if (DATABASE_SSL === 'off') return false
  if (DATABASE_SSL === 'require') return { rejectUnauthorized: false }
  return { rejectUnauthorized: true, ...(DATABASE_SSL_CA && { ca: fs.readFileSync(DATABASE_SSL_CA, 'utf8') }) }
}

export function crearPool(config) {
  if (!config.DATABASE_URL) return null
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: opcionesSsl(config),
  })
  // Un error en una conexión inactiva (p. ej. la base se reinició) no debe tumbar el servidor
  pool.on('error', (err) => console.error('[pg] conexión inactiva con error:', err.message))
  return pool
}

// Envuelve el pool con las operaciones que usan los repositorios
export function crearDb(pool) {
  if (!pool) return null
  return {
    pool,

    consulta(sql, params) {
      return pool.query(sql, params)
    },

    // Ejecuta `trabajo` dentro de una transacción. Si `trabajo` lanza un error,
    // se deshace todo (ROLLBACK) y el error sigue su camino; si no, se confirma (COMMIT).
    async conTransaccion(trabajo) {
      const cliente = await pool.connect()
      try {
        await cliente.query('BEGIN')
        const resultado = await trabajo(cliente)
        await cliente.query('COMMIT')
        return resultado
      } catch (err) {
        await cliente.query('ROLLBACK').catch(() => {})
        throw err
      } finally {
        cliente.release()
      }
    },

    // true si la base responde
    async verificar() {
      try {
        await pool.query('SELECT 1')
        return true
      } catch (err) {
        console.error('[pg] la base no responde:', err.message || err.code || String(err))
        return false
      }
    },

    cerrar() {
      return pool.end()
    },
  }
}
