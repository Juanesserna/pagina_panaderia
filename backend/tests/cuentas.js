// Cuentas para las pruebas (fase 4.9a: las sesiones son de cuentas reales y sus permisos).
//   · sesionDe(app, container, 'Vendedor', persona, sufijo) → cabecera Authorization de esa cuenta
//   · borrarCuentas(db, persona) → limpia en PostgreSQL las cuentas creadas con ese sufijo
//   · asegurarGerenteSemilla(url) → en la base de pruebas, el Gerente de SEED_ADMIN_* (lo llama setupEnv)
import bcrypt from 'bcryptjs'
import pg from 'pg'
import request from 'supertest'

export const PASSWORD_PRUEBA = 'Clave-De-Prueba-2026!'
const HASH_PRUEBA = bcrypt.hashSync(PASSWORD_PRUEBA, 4) // pocas rondas: solo pruebas
const ROLES = ['Gerente', 'Vendedor', 'Panadero', 'Cliente']

export const emailDe = (rol, sufijo) => `${rol.toLowerCase()}.${sufijo}@test.local`

export async function crearCuenta(container, rol, persona, sufijo) {
  const email = emailDe(rol, sufijo)
  if (!(await container.usuarioRepository.buscarPorEmail(email))) {
    await container.usuarioRepository.crearCuentaEmpleado({
      empleado: {
        nombre: `${rol} ${persona}`, tipoDocumento: 'CC',
        numeroDocumento: `9${sufijo}${ROLES.indexOf(rol)}`, telefono: '3001234567',
      },
      email, passwordHash: HASH_PRUEBA, rol,
    })
  }
  return container.usuarioRepository.buscarPorEmail(email)
}

export async function sesionDe(app, container, rol, persona, sufijo) {
  await crearCuenta(container, rol, persona, sufijo)
  const r = await request(app).post('/api/auth/login').send({ email: emailDe(rol, sufijo), password: PASSWORD_PRUEBA })
  if (r.status !== 200) throw new Error(`No se pudo iniciar sesión como ${rol}: ${r.status} ${r.body?.message}`)
  return { Authorization: `Bearer ${r.body.token}` }
}

export async function borrarCuentas(db, persona) {
  const patron = `% ${persona}`
  const { rows } = await db.consulta('SELECT id_usuario FROM tb_empleados WHERE nombre LIKE $1 AND id_usuario IS NOT NULL', [patron])
  await db.consulta('DELETE FROM tb_empleados WHERE nombre LIKE $1', [patron])
  if (rows.length) {
    const ids = rows.map((f) => f.id_usuario)
    await db.consulta('DELETE FROM tb_tokens_autenticacion WHERE id_usuario = ANY($1::int[])', [ids])
    await db.consulta('DELETE FROM tb_usuarios WHERE id_usuario = ANY($1::int[])', [ids])
  }
}

// Las pruebas inician sesión con SEED_ADMIN_* también contra PostgreSQL
export async function asegurarGerenteSemilla(url) {
  const cliente = new pg.Client({ connectionString: url })
  await cliente.connect()
  try {
    await cliente.query(
      `INSERT INTO tb_usuarios (email, password_hash, estado, id_rol)
       VALUES ($1, $2, true, (SELECT id_rol FROM tb_roles WHERE nombre = 'Gerente'))
       ON CONFLICT ((lower(email))) DO UPDATE SET password_hash = EXCLUDED.password_hash, estado = true, id_rol = EXCLUDED.id_rol`,
      [process.env.SEED_ADMIN_EMAIL, bcrypt.hashSync(process.env.SEED_ADMIN_PASSWORD, 4)]
    )
  } finally {
    await cliente.end()
  }
}
