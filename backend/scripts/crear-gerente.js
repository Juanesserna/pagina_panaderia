// npm run crear-gerente
// Crea el primer Gerente: su empleado (o vincula uno que ya exista con ese documento) y su cuenta activa.
// Usa DATABASE_URL de backend/.env. Pide los datos aquí en la terminal: la contraseña no se muestra
// mientras se escribe y nunca se guarda en texto (solo su hash bcrypt).
import readline from 'node:readline'
import { config } from '../src/main/config.js'
import { crearDb, crearPool } from '../src/infrastructure/database/db.js'
import { UsuarioRepositoryPostgres } from '../src/infrastructure/auth/UsuarioRepositories.js'
import { crearCasosAuth } from '../src/application/auth/casosAuth.js'
import { errorPasswordNueva } from '../src/domain/auth/password.js'

function salir(mensaje) {
  console.error(`❌ ${mensaje}`)
  process.exit(1)
}

if (!config.DATABASE_URL) salir('Falta DATABASE_URL en backend/.env (mira backend/.env.example)')
if (!process.stdin.isTTY) salir('Corre este comando en una terminal: pide los datos de forma interactiva.')

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
let oculto = false
// Mientras se escribe la contraseña no se repite lo tecleado
const escribirOriginal = rl._writeToOutput.bind(rl)
rl._writeToOutput = (texto) => {
  if (!oculto) return escribirOriginal(texto)
  if (texto.includes('\n') || texto.includes('\r')) escribirOriginal('\n')
}

const preguntar = (texto) => new Promise((resolver) => rl.question(texto, (r) => resolver(r.trim())))
async function preguntarOculto(texto) {
  process.stdout.write(texto)
  oculto = true
  const respuesta = await new Promise((resolver) => rl.question('', resolver))
  oculto = false
  return respuesta
}

console.log('Crear Gerente de Al Horno')
console.log(`Base: ${new URL(config.DATABASE_URL).hostname}\n`)

const datos = {
  nombre: await preguntar('Nombre completo: '),
  tipoDocumento: (await preguntar('Tipo de documento (CC, CE o PPT): ')).toUpperCase(),
  numeroDocumento: await preguntar('Número de documento: '),
  telefono: await preguntar('Celular (10 dígitos, empieza por 3): '),
  email: await preguntar('Correo (con este inicia sesión): '),
}

console.log('\nContraseña: mínimo 15 caracteres, con mayúscula, minúscula, número y carácter especial.')
let password
for (;;) {
  password = await preguntarOculto('Contraseña: ')
  const error = errorPasswordNueva(password)
  if (error) {
    console.log(`  ${error}`)
    continue
  }
  if ((await preguntarOculto('Repite la contraseña: ')) === password) break
  console.log('  Las contraseñas no coinciden. Intenta de nuevo.')
}
rl.close()

const pool = crearPool(config)
try {
  const auth = crearCasosAuth({ usuarioRepository: new UsuarioRepositoryPostgres({ db: crearDb(pool) }), tokenService: null })
  const id = await auth.crearGerente({ ...datos, password })
  console.log(`\n✅ Gerente creado (usuario ${id}). Ya puede iniciar sesión en el panel con ${datos.email.toLowerCase()}.`)
} catch (err) {
  // Errores de validación: el mensaje dice qué dato corregir
  salir(err.details?.campo || err.code === 'CONFLICTO' ? err.message : `No se pudo crear: ${err.message}`)
} finally {
  await pool.end()
}
