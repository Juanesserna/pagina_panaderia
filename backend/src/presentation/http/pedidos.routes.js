import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'
import { MAX_LINEAS_VENTA } from '../../domain/ventas/Venta.js'

// API de pedidos (ventas con canal "encargo").
// Respuesta: la misma de una venta (ver ventas.routes.js) más fechaEntrega e idOrden (orden de producción activa o null).
// En el listado los comprobantes no traen enlace; en el detalle sí (vence en minutos).
const idParam = z.object({ id: z.coerce.number().int().positive() })
const comprobanteParams = z.object({ id: z.coerce.number().int().positive(), slot: z.coerce.number().int().min(1).max(2) })

// Formatos y rangos los revisa el dominio; aquí solo tipos
const crearBody = z.object({
  idCliente: z.number().int().positive(),
  metodo: z.string().max(20),
  pagoUnico: z.boolean(),
  fechaEntrega: z.string().datetime({ offset: true }),
  items: z.array(z.object({ idProducto: z.number().int(), cantidad: z.number() }).strict()).min(1).max(MAX_LINEAS_VENTA),
}).strict()
const estadoBody = z.object({
  estado: z.string().max(20),
  password: z.string().max(200).optional(),
  motivo: z.string().max(300).nullable().optional(),
}).strict()
const comprobanteBody = z.object({ imagen: z.string().max(3_000_000) }).strict()

export function pedidosRouter(casos) {
  const r = Router()
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)
  // El Vendedor solo consulta pedidos: crearlos, cambiarles el estado y registrar abonos es del Gerente
  const ver = puede('Pedidos', 'Buscar')

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/catalogo', puede('Pedidos', 'Crear pedido'), wrap(async (_req, res) => res.json(await casos.catalogo())))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', puede('Pedidos', 'Crear pedido'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body, req.usuario))
  }))

  // Anular exige además la contraseña (lo revisa el caso de uso)
  r.patch('/:id/estado', puede('Pedidos', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body, req.usuario))
  }))

  // Imagen como data URL (PNG, JPG o WEBP, máximo 2 MB)
  r.put('/:id/comprobantes/:slot', puede('Pedidos', 'Registrar abonos'), validar(comprobanteParams, 'params'), validar(comprobanteBody), wrap(async (req, res) => {
    res.json(await casos.subirComprobante(req.params.id, req.params.slot, req.body, req.usuario))
  }))

  // Orden de producción del pedido → { orden, omitidos: [{ idProducto, nombre, motivo }], pedido }
  r.post('/:id/orden', puede('Pedidos', 'Generar orden de producción'), validar(idParam, 'params'), wrap(async (req, res) => {
    res.status(201).json(await casos.generarOrden(req.params.id, req.usuario))
  }))

  return r
}
