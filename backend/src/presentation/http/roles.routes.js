import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede, requirePermiso } from './auth.middleware.js'

// API de roles. Respuesta: { id, nombre, activo, sistema, permisos: { modulo: [acciones] },
//                           usuariosAsignados, usuariosActivos }
//   GET /permisos → catálogo { modulo: [acciones] }
const idParam = z.object({ id: z.coerce.number().int().positive() })
const permisos = z.record(z.string().max(40), z.array(z.string().max(60)).max(20))
const crearBody = z.object({ nombre: z.string().max(80), permisos }).strict()
const editarBody = z.object({ nombre: z.string().max(80).optional(), permisos: permisos.optional() }).strict()
const estadoBody = z.object({ activo: z.boolean() }).strict()

export function rolesRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  // La pantalla Usuarios también necesita la lista de roles para asignarlos
  const ver = requirePermiso(['Roles', 'Buscar'], ['Usuarios', 'Crear'], ['Usuarios', 'Editar'])

  r.get('/permisos', puede('Roles', 'Buscar'), wrap(async (_req, res) => res.json(await casos.catalogo())))
  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))
  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))
  r.post('/', puede('Roles', 'Crear'), validar(crearBody), wrap(async (req, res) => res.status(201).json(await casos.crear(req.body))))
  r.put('/:id', puede('Roles', 'Editar'), validar(idParam, 'params'), validar(editarBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))
  r.patch('/:id/estado', puede('Roles', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body))
  }))
  r.delete('/:id', puede('Roles', 'Eliminar'), validar(idParam, 'params'), wrap(async (req, res) => {
    await casos.eliminar(req.params.id)
    res.status(204).end()
  }))
  return r
}
