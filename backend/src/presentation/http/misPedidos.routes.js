import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'
import { MAX_LINEAS_VENTA } from '../../domain/ventas/Venta.js'

// Tienda con sesión de cliente: comprar y "Mis pedidos" (solo sus compras de la página).
//   GET  /            → [venta]            (Mis pedidos · Buscar)
//   GET  /:id         → venta con enlaces  (Mis pedidos · Ver detalle)
//   POST /            → venta creada       { items: [{ idProducto, cantidad }] }
//   PUT  /:id/comprobante → venta          { imagen } (data URL), solo si está pendiente
const idParam = z.object({ id: z.coerce.number().int().positive() })
const crearBody = z.object({
  items: z.array(z.object({ idProducto: z.number().int(), cantidad: z.number() }).strict()).min(1).max(MAX_LINEAS_VENTA),
}).strict()
const comprobanteBody = z.object({ imagen: z.string().max(3_000_000) }).strict()

export function misPedidosRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', puede('Mis pedidos', 'Buscar'), wrap(async (req, res) => res.json(await casos.listar(req.usuario))))
  r.get('/:id', puede('Mis pedidos', 'Ver detalle'), validar(idParam, 'params'),
    wrap(async (req, res) => res.json(await casos.obtener(req.params.id, req.usuario))))
  r.post('/', puede('Mis pedidos', 'Buscar'), validar(crearBody),
    wrap(async (req, res) => res.status(201).json(await casos.crear(req.body, req.usuario))))
  r.put('/:id/comprobante', puede('Mis pedidos', 'Subir comprobante'), validar(idParam, 'params'), validar(comprobanteBody),
    wrap(async (req, res) => res.json(await casos.subirComprobante(req.params.id, req.body, req.usuario))))
  return r
}
