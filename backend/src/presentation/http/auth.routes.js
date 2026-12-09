import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'

const loginBody = z.object({ email: z.string().trim().email().max(120), password: z.string().min(1).max(128) }).strict()
const perfilBody = z.object({
  email: z.string().max(120).optional(),
  telefono: z.string().max(20).optional(),
}).strict()
const passwordBody = z.object({ actual: z.string().min(1).max(128), nueva: z.string().min(1).max(128) }).strict()

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

// Público: POST /login (con límite de intentos fallidos, ver app.js)
export const authRouter = (auth, { limiteIntentos }) => {
  const r = Router()
  r.post('/login', limiteIntentos, validar(loginBody), wrap(async (req, res) => res.json(await auth.login(req.body))))
  return r
}

// Con sesión: mi perfil y mi contraseña
export const miCuentaRouter = (auth, { limiteIntentos }) => {
  const r = Router()
  r.get('/', wrap(async (req, res) => res.json(await auth.perfil(req.usuario.id))))
  r.put('/', validar(perfilBody), wrap(async (req, res) => res.json(await auth.actualizarPerfil(req.usuario.id, req.body))))
  r.put('/password', limiteIntentos, validar(passwordBody), wrap(async (req, res) => {
    await auth.cambiarPassword(req.usuario.id, req.body)
    res.status(204).end()
  }))
  return r
}
