import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'
import { MAX_LINEAS_VENTA } from '../../domain/ventas/Venta.js'

// API de ventas del panel (presenciales y de la página).
// Respuesta: { id, fecha, canal, estado, metodo, pagoUnico, pagosPermitidos, total, productos,
//              cliente: { id, nombre, tipoDocumento, numeroDocumento, generico },
//              items: [{ idProducto, nombre, cantidad, precioUnitario, subtotal }],
//              comprobantes: [{ slot, fecha, url? }], historial: [{ estado, fecha, motivo }] }
// En el listado los comprobantes no traen enlace; en el detalle sí (vence en minutos).
const idParam = z.object({ id: z.coerce.number().int().positive() })
const comprobanteParams = z.object({ id: z.coerce.number().int().positive(), slot: z.coerce.number().int().min(1).max(2) })

// Formatos y rangos los revisa el dominio; aquí solo tipos
const crearBody = z.object({
  idCliente: z.number().int().positive().nullable().optional(),
  metodo: z.string().max(20),
  items: z.array(z.object({ idProducto: z.number().int(), cantidad: z.number() }).strict()).min(1).max(MAX_LINEAS_VENTA),
}).strict()
const estadoBody = z.object({
  estado: z.string().max(20),
  password: z.string().max(200).optional(),
  motivo: z.string().max(300).nullable().optional(),
}).strict()
const comprobanteBody = z.object({ imagen: z.string().max(3_000_000) }).strict()

export function ventasRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  const ver = puede('Ventas', 'Buscar')

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/catalogo', puede('Ventas', 'Crear venta'), wrap(async (_req, res) => res.json(await casos.catalogo())))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', puede('Ventas', 'Crear venta'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body, req.usuario))
  }))

  // Anular exige además el permiso "Anular venta" y la contraseña (lo revisa el caso de uso)
  r.patch('/:id/estado', puede('Ventas', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body, req.usuario))
  }))

  // Imagen como data URL (PNG, JPG o WEBP, máximo 2 MB)
  r.put('/:id/comprobantes/:slot', puede('Ventas', 'Registrar captura de pago'), validar(comprobanteParams, 'params'), validar(comprobanteBody), wrap(async (req, res) => {
    res.json(await casos.subirComprobante(req.params.id, req.params.slot, req.body, req.usuario))
  }))

  return r
}
