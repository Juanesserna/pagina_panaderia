import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'

// API de empleados: solo el Gerente (rol admin).
// Respuesta: { id, nombre, tipoDocumento, numeroDocumento, telefono, activo, idUsuario }
const idParam = z.object({ id: z.coerce.number().int().positive() })
// Formatos los revisa el dominio; aquí solo tipos
const datosBody = z.object({
  nombre: z.string().max(200),
  tipoDocumento: z.string().max(5),
  numeroDocumento: z.string().max(40),
  telefono: z.string().max(20),
}).strict()
const estadoBody = z.object({ activo: z.boolean() }).strict()

export function empleadosRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  r.get('/', puede('Empleados', 'Buscar'), wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', puede('Empleados', 'Buscar'), validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', puede('Empleados', 'Crear'), validar(datosBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  r.put('/:id', puede('Empleados', 'Editar'), validar(idParam, 'params'), validar(datosBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  r.patch('/:id/estado', puede('Empleados', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body, req.usuario.id))
  }))

  return r
}
