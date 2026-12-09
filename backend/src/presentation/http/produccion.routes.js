import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede, requirePermiso } from './auth.middleware.js'
import { MAX_PRODUCTOS_ORDEN } from '../../domain/produccion/Orden.js'

// API de producción.
//   GET    /catalogo                              productos que se pueden producir (con ficha y tiempo)
//   GET    /ordenes · /ordenes/:id
//   GET    /encargados                            panaderos con cuenta activa: [{ id, nombre }]
//   POST   /ordenes                               { items: [{ idProducto, cantidad }], idEncargado? }
//   PUT    /ordenes/:id                           { items, idEncargado? } (los completados se envían sin cambios)
//   PATCH  /ordenes/:id/productos/:idProducto     { estado: 'en proceso'|'completado', cantidadProducida? }
//          Si con eso termina una orden de pedido que produjo menos de lo pedido, la respuesta trae
//          ordenAdicional: { id, items } (orden nueva con lo que faltó) o { error, items } (no se pudo crear)
//   POST   /ordenes/:id/cancelar                  { password }
//   DELETE /ordenes/:id                           { password }
// Orden: { id, automatica, idEmpleado, idEncargado, empleado: { id, nombre, documento } | null (quien la creó),
//          encargado: { id, nombre } | null, idPedido, fechaSolicitud, fechaPrevista, fechaFabricacion,
//          fechaEstado, estado, historial: [{ estado, fecha }], items: [{ idProducto, nombre, unidad,
//          cantidadSolicitada, cantidadProducida, estado, fechaEstado }] }
const idParam = z.object({ id: z.coerce.number().int().positive() })
const productoParam = idParam.extend({ idProducto: z.coerce.number().int().positive() })

// Rangos y repetidos los revisa el dominio; aquí solo tipos
const itemsBody = z.object({
  items: z.array(z.object({
    idProducto: z.number().int().positive(),
    cantidad: z.number().int(),
  }).strict()).max(MAX_PRODUCTOS_ORDEN),
  idEncargado: z.number().int().positive().nullable().optional(), // panadero a cargo (null = sin asignar)
}).strict()

const estadoBody = z.object({
  estado: z.enum(['en proceso', 'completado']),
  cantidadProducida: z.number().int().min(0).max(1_000_000).nullable().optional(),
}).strict()

const passwordBody = z.object({ password: z.string().max(200) }).strict()

export function produccionRouter(casos) {
  const r = Router()
  const ver = requirePermiso(['Producción', 'Buscar'], ['Notificaciones', 'Ver notificaciones'])
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/catalogo', puede('Producción', 'Buscar'), wrap(async (_req, res) => {
    res.json(await casos.catalogo())
  }))

  r.get('/ordenes', ver, wrap(async (_req, res) => {
    res.json(await casos.listar())
  }))

  r.get('/ordenes/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => {
    res.json(await casos.obtener(req.params.id))
  }))

  // Panaderos que pueden quedar a cargo de una orden: [{ id, nombre }]
  r.get('/encargados', requirePermiso(['Producción', 'Crear'], ['Producción', 'Editar']), wrap(async (_req, res) => {
    res.json(await casos.encargados())
  }))

  r.post('/ordenes', puede('Producción', 'Crear'), validar(itemsBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body, {}, req.usuario))
  }))

  r.put('/ordenes/:id', puede('Producción', 'Editar'), validar(idParam, 'params'), validar(itemsBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  r.patch('/ordenes/:id/productos/:idProducto', puede('Producción', 'Cambiar estado'), validar(productoParam, 'params'), validar(estadoBody),
    wrap(async (req, res) => {
      res.json(await casos.cambiarEstadoProducto(req.params.id, req.params.idProducto, req.body, req.usuario))
    }))

  r.post('/ordenes/:id/cancelar', puede('Producción', 'Editar'), validar(idParam, 'params'), validar(passwordBody), wrap(async (req, res) => {
    res.json(await casos.cancelar(req.params.id, req.body, req.usuario))
  }))

  r.delete('/ordenes/:id', puede('Producción', 'Eliminar'), validar(idParam, 'params'), validar(passwordBody), wrap(async (req, res) => {
    await casos.eliminar(req.params.id, req.body, req.usuario)
    res.status(204).send()
  }))

  return r
}
