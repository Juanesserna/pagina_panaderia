import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'
import { ESTADOS_COMPRA, MAX_LINEAS } from '../../domain/compras/Compra.js'

// API de compras. Una compra solo se registra o se anula: no se edita ni se elimina.
// Respuesta: { id, fechaRegistro, idProveedor, proveedor, numeroFactura, fechaFactura, horaFactura, descuento,
//              ivaTotal, estado: 'registrada'|'anulada', notas, subtotal, total,
//              detalle: [{ id, idInsumo, insumo, categoria, unidad, cantidad, valorUnitario, descuento, subtotal,
//                          idLote, codigoLote, cantidadDisponible, fechaVencimiento }] }
const idParam = z.object({ id: z.coerce.number().int().positive() })

// Formatos y rangos los revisa el dominio; aquí solo tipos
const lineaBody = z.object({
  idInsumo: z.number().int().positive(),
  cantidad: z.number(),
  valorUnitario: z.number(),
  descuento: z.number().default(0),
  fechaVencimiento: z.string().max(10),
}).strict()

const registrarBody = z.object({
  idProveedor: z.number().int().positive(),
  numeroFactura: z.string().max(80),
  fechaFactura: z.string().max(10),
  horaFactura: z.string().max(5).nullable().optional(),
  descuento: z.number().default(0),
  ivaTotal: z.number().default(0),
  notas: z.string().max(1000).nullable().optional(),
  detalle: z.array(lineaBody).min(1).max(MAX_LINEAS),
}).strict()

// Solo se puede pasar a anulada
const estadoBody = z.object({ estado: z.literal(ESTADOS_COMPRA.ANULADA) }).strict()

export function comprasRouter(casos) {
  const r = Router()
  const ver = puede('Compras', 'Buscar')
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', puede('Compras', 'Crear'), validar(registrarBody), wrap(async (req, res) => {
    res.status(201).json(await casos.registrar(req.body))
  }))

  r.patch('/:id/estado', puede('Compras', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.anular(req.params.id))
  }))

  return r
}
