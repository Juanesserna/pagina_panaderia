import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { requireRol } from './auth.middleware.js'
import { MAX_NOMBRE_INSUMO } from '../../domain/insumos/Insumo.js'

// API de insumos.
// Respuesta: { id, nombre, idCategoria, categoria, idUnidadMedida, unidad, stockMinimo, stockActual,
//              costoMaximo, activo, compras, recetas, lotes: [...] }
// El stock y los lotes no se editan aquí: salen de las compras.
const idParam = z.object({ id: z.coerce.number().int().positive() })

const datos = {
  nombre: z.string().max(MAX_NOMBRE_INSUMO + 20),
  idCategoria: z.number().int().positive(),
  idUnidadMedida: z.number().int().positive(),
  stockMinimo: z.number().min(0),
  activo: z.boolean(),
}

const crearBody = z.object({
  ...datos,
  stockMinimo: datos.stockMinimo.default(0),
  activo: datos.activo.default(true),
}).strict()
const actualizarBody = z.object(datos).partial().strict()
const estadoBody = z.object({ activo: z.boolean() }).strict()

export function insumosRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', requireRol('admin'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  r.put('/:id', requireRol('admin'), validar(idParam, 'params'), validar(actualizarBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  r.patch('/:id/estado', requireRol('admin'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body.activo))
  }))

  r.delete('/:id', requireRol('admin'), validar(idParam, 'params'), wrap(async (req, res) => {
    await casos.eliminar(req.params.id)
    res.status(204).send()
  }))

  return r
}
