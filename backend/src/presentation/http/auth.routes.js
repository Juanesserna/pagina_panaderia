import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'

const loginBody = z.object({ email: z.string().trim().email().max(120), password: z.string().min(1).max(128) }).strict()
const perfilBody = z.object({
  email: z.string().max(120).optional(),
  telefono: z.string().max(20).optional(),
}).strict()
const passwordBody = z.object({ actual: z.string().min(1).max(128), nueva: z.string().min(1).max(128) }).strict()
const token = z.string().min(10).max(200)
const emailRecuperar = z.string().trim().max(120)
const codigo = z.string().trim().max(10)
const registroBody = z.object({
  nombre: z.string().max(120),
  tipoDocumento: z.string().max(5),
  numeroDocumento: z.string().max(20),
  email: z.string().max(120),
  password: z.string().max(128),
}).strict()

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

// Público: login, invitación y recuperar contraseña (con límites por IP, ver app.js)
export const authRouter = (auth, { limiteIntentos, limiteCorreos, cuentas }) => {
  const r = Router()
  const sinContenido = (fn) => wrap(async (req, res) => { await fn(req.body); res.status(204).end() })
  r.post('/login', limiteIntentos, validar(loginBody), wrap(async (req, res) => res.json(await auth.login(req.body))))

  // Registro de clientes en la tienda: crea la cuenta y entra de una vez → { token, usuario: perfil completo }
  r.post('/registro', limiteIntentos, validar(registroBody), wrap(async (req, res) => {
    const { id } = await cuentas.registrarCliente(req.body)
    const { token } = await auth.login({ email: req.body.email, password: req.body.password })
    res.status(201).json({ token, usuario: await auth.perfil(id) })
  }))

  r.post('/invitacion/verificar', limiteIntentos, validar(z.object({ token }).strict()),
    wrap(async (req, res) => res.json(await cuentas.verificarInvitacion(req.body))))
  r.post('/invitacion/aceptar', limiteIntentos, validar(z.object({ token, password: z.string().max(128) }).strict()),
    sinContenido(cuentas.aceptarInvitacion))

  r.post('/recuperar', limiteCorreos, validar(z.object({ email: emailRecuperar }).strict()), sinContenido(cuentas.solicitarRecuperacion))
  r.post('/recuperar/verificar', limiteIntentos, validar(z.object({ email: emailRecuperar, codigo }).strict()),
    sinContenido(cuentas.verificarCodigo))
  r.post('/recuperar/restablecer', limiteIntentos,
    validar(z.object({ email: emailRecuperar, codigo, password: z.string().max(128) }).strict()),
    sinContenido(cuentas.restablecerPassword))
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
