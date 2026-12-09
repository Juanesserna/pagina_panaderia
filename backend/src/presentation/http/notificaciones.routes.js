import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'

// Notificaciones del usuario con sesión (solo las de sus módulos; "leida" es la suya).
//   GET   /                → [{ id, tipo, descripcion, fecha, leida, idVenta, idInsumo, idProducto, idOrden, idCompra }]
//   POST  /revisar         → revisa stock y lotes ya (también se hace cada minuto) y devuelve la lista
//   PATCH /:id             { leida } → la notificación
//   POST  /leer-todas      → { marcadas }
const idParam = z.object({ id: z.coerce.number().int().positive() })

export function notificacionesRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  r.use(puede('Notificaciones', 'Ver notificaciones'))

  r.get('/', wrap(async (req, res) => res.json(await casos.listar(req.usuario))))
  r.post('/revisar', wrap(async (req, res) => {
    await casos.revisarInventario()
    res.json(await casos.listar(req.usuario))
  }))
  r.post('/leer-todas', wrap(async (req, res) => res.json(await casos.marcarTodas(req.usuario))))
  r.patch('/:id', validar(idParam, 'params'), validar(z.object({ leida: z.boolean() }).strict()),
    wrap(async (req, res) => res.json(await casos.marcar(req.params.id, req.body.leida, req.usuario))))
  return r
}
