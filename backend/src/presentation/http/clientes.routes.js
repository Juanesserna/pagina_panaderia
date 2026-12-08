import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { requireRol } from './auth.middleware.js'

// API de clientes (fase 4.7: lo que usan los formularios de Ventas y Pedidos).
// Respuesta: { id, nombre, tipoDocumento, numeroDocumento, generico }
const idParam = z.object({ id: z.coerce.number().int().positive() })
const buscarQuery = z.object({
  buscar: z.string().max(120).default(''),
  limite: z.coerce.number().int().min(1).max(50).default(20),
})
// Formatos los revisa el dominio; aquí solo tipos
const crearBody = z.object({
  nombre: z.string().max(200),
  tipoDocumento: z.string().max(5),
  numeroDocumento: z.string().max(40),
}).strict()

export function clientesRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', validar(buscarQuery, 'query'), wrap(async (req, res) => res.json(await casos.buscar(req.query))))

  r.get('/:id', validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', requireRol('admin', 'vendedor'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  return r
}
