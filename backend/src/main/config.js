// Configuración del backend: el ÚNICO lugar que lee el archivo .env.
// El resto del código importa `config` y nunca usa process.env directamente.
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

// backend/.env (no se sube a git; la plantilla es backend/.env.example).
// Las variables ya definidas en el sistema tienen prioridad sobre el archivo.
const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true })

// Solo para desarrollo y tests: en producción hay que definir una propia.
const JWT_SECRET_DESARROLLO = 'NVtxwxjHkOOF6lF8AhZ7Ge78snHpxMa1OChLeEgmbk5g6IjvzlA3bkU63_t-Er0f'

// Una variable vacía ("DATABASE_URL=") cuenta como no definida
const opcional = (tipo) => z.preprocess((v) => (v === '' ? undefined : v), tipo.optional())

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),

    // Base de datos. Sin DATABASE_URL el backend trabaja en memoria (datos de ejemplo).
    DATABASE_URL: opcional(z.string().url('DATABASE_URL debe ser una URL postgresql://...')),
    // off: sin cifrado (Postgres local) · require: cifrado sin verificar el certificado
    // · verify-full: cifrado verificando el certificado (Supabase en producción, con DATABASE_SSL_CA)
    DATABASE_SSL: z.enum(['off', 'require', 'verify-full']).default('off'),
    DATABASE_SSL_CA: opcional(z.string()),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),

    JWT_SECRET: opcional(z.string().min(32, 'JWT_SECRET debe tener 32 caracteres o más')),
    JWT_EXPIRES_IN: z.string().default('8h'),
    SEED_ADMIN_EMAIL: z.string().email().default('admin@alhorno.local'),
    SEED_ADMIN_PASSWORD: z.string().min(8).default('cambiar_en_local'),

    // Comprobantes de pago en Supabase Storage (bucket PRIVADO). La llave de servicio solo vive aquí,
    // nunca en el frontend. Sin estas variables, en desarrollo se guardan en backend/.archivos.
    SUPABASE_URL: opcional(z.string().url('SUPABASE_URL debe ser una URL https://...')),
    SUPABASE_SERVICE_ROLE_KEY: opcional(z.string().min(20)),
    SUPABASE_BUCKET_COMPROBANTES: z.string().regex(/^[a-z0-9-]{3,63}$/).default('comprobantes'),

    // Dirección del frontend: los enlaces de invitación apuntan aquí
    APP_URL: z.string().url().default('http://localhost:5173'),
    // Correo con Gmail (contraseña de aplicación). Sin ellos, los correos se muestran en la consola.
    GMAIL_USER: opcional(z.string().email()),
    GMAIL_APP_PASSWORD: opcional(z.string().min(16)),

    // on: genera la orden automática al iniciar cada franja · off: no la genera (ej: un segundo servidor)
    PRODUCCION_AUTOMATICA: z.enum(['on', 'off']).default('on'),
  })
  .superRefine((c, ctx) => {
    if (c.NODE_ENV !== 'production') return
    const falta = (campo, mensaje) => ctx.addIssue({ code: 'custom', path: [campo], message: mensaje })
    if (!c.DATABASE_URL) falta('DATABASE_URL', 'En producción el backend necesita la base de datos')
    if (!c.JWT_SECRET || c.JWT_SECRET === JWT_SECRET_DESARROLLO) {
      falta('JWT_SECRET', 'En producción define un JWT_SECRET propio (no el de desarrollo)')
    }
    if (c.DATABASE_SSL === 'off') falta('DATABASE_SSL', 'En producción la conexión a la base debe ir cifrada')
    if (!c.SUPABASE_URL || !c.SUPABASE_SERVICE_ROLE_KEY) {
      falta('SUPABASE_URL', 'En producción los comprobantes van a Supabase Storage: define SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY')
    }
  })
  .transform((c) => ({ ...c, JWT_SECRET: c.JWT_SECRET ?? JWT_SECRET_DESARROLLO }))

// Lee y valida la configuración. Si algo está mal, el servidor no arranca y dice qué falta.
export function leerConfig(env = process.env) {
  const resultado = schema.safeParse(env)
  if (!resultado.success) {
    const detalle = resultado.error.issues.map((i) => `  · ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Configuración inválida (revisa backend/.env):\n${detalle}`)
  }
  return Object.freeze(resultado.data)
}

export const config = leerConfig()
