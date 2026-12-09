import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede } from './auth.middleware.js'

// Dashboard (permiso del módulo Dashboard).
//   GET /?desde=aaaa-mm-dd&hasta=aaaa-mm-dd → { desde, hasta, kpis, serie, pedidosRecientes, masVendidos }
//   Sin fechas: los últimos 7 días.
const consulta = z.object({
  desde: z.string().optional(),
  hasta: z.string().optional(),
})

export function dashboardRouter(casos) {
  const r = Router()
  r.get('/', puede('Dashboard', 'Filtrar por fecha'), validar(consulta, 'query'), (req, res, next) =>
    casos.resumen(req.query).then((d) => res.json(d)).catch(next))
  return r
}
