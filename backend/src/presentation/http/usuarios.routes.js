import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'

// API de cuentas de usuario. Respuesta: { id, email, idRol, rol, rolActivo, estado: 'Activo'|'Inactivo'|'Pendiente',
//   tipoPerfil: 'Empleado'|'Cliente'|null, idPerfil, nombre, tipoDocumento, documento, telefono, perfilActivo }
//   POST / → { usuario, enlace, correoEnviado } (el enlace de invitación solo se muestra aquí)
//   POST /:id/invitacion → { enlace, correoEnviado } (anula el enlace anterior)
const idParam = z.object({ id: z.coerce.number().int().positive() })
const crearBody = z.object({
  idEmpleado: z.number().int().positive(),
  email: z.string().max(120),
  idRol: z.number().int().positive(),
}).strict()
const editarBody = z.object({ email: z.string().max(120).optional(), idRol: z.number().int().positive().optional() }).strict()
const estadoBody = z.object({ activo: z.boolean() }).strict()

export function usuariosRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  const ver = puede('Usuarios', 'Buscar')

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))
  r.get('/empleados-disponibles', puede('Usuarios', 'Crear'), wrap(async (_req, res) => res.json(await casos.empleadosDisponibles())))
  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))
  r.post('/', puede('Usuarios', 'Crear'), validar(crearBody), wrap(async (req, res) => res.status(201).json(await casos.crear(req.body))))
  r.post('/:id/invitacion', puede('Usuarios', 'Crear'), validar(idParam, 'params'), wrap(async (req, res) => {
    res.json(await casos.reenviarInvitacion(req.params.id))
  }))
  r.put('/:id', puede('Usuarios', 'Editar'), validar(idParam, 'params'), validar(editarBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body, req.usuario.id))
  }))
  r.patch('/:id/estado', puede('Usuarios', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body, req.usuario.id))
  }))
  return r
}
