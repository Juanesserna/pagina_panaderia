import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { requireRol } from './auth.middleware.js'

// API de clientes: pantalla de Clientes y formularios de Ventas y Pedidos.
// Respuesta: { id, nombre, tipoDocumento, numeroDocumento, generico, idUsuario }
const idParam = z.object({ id: z.coerce.number().int().positive() })
const buscarQuery = z.object({
  buscar: z.string().max(120).default(''),
  limite: z.coerce.number().int().min(1).max(50).default(20),
})
// Formatos los revisa el dominio; aquí solo tipos
const datosBody = z.object({
  nombre: z.string().max(200),
  tipoDocumento: z.string().max(5),
  numeroDocumento: z.string().max(40),
}).strict()

export function clientesRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  const gestiona = requireRol('admin', 'vendedor')

  // Búsqueda para los formularios (el genérico va primero)
  r.get('/', validar(buscarQuery, 'query'), wrap(async (req, res) => res.json(await casos.buscar(req.query))))

  // Listado completo de la pantalla de Clientes (sin el genérico)
  r.get('/listado', gestiona, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', gestiona, validar(datosBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  r.put('/:id', gestiona, validar(idParam, 'params'), validar(datosBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  return r
}
