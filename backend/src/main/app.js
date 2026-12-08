import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { config } from './config.js'
import { buildContainer } from './container.js'
import { authRouter } from '../presentation/http/auth.routes.js'
import { ventasRouter } from '../presentation/http/ventas.routes.js'
import { pedidosRouter } from '../presentation/http/pedidos.routes.js'
import { productosRouter } from '../presentation/http/productos.routes.js'
import { categoriasRouter } from '../presentation/http/categorias.routes.js'
import { proveedoresRouter } from '../presentation/http/proveedores.routes.js'
import { insumosRouter } from '../presentation/http/insumos.routes.js'
import { comprasRouter } from '../presentation/http/compras.routes.js'
import { produccionRouter } from '../presentation/http/produccion.routes.js'
import { clientesRouter } from '../presentation/http/clientes.routes.js'
import { requireAuth } from '../presentation/http/auth.middleware.js'
import { errorHandler } from '../presentation/http/errorHandler.js'

export async function createApp(container) {
  const c = await (container ?? buildContainer())
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: config.CORS_ORIGIN.split(',').map((s) => s.trim()) }))

  // Solo la ruta de comprobantes admite cuerpos grandes (imágenes base64); el resto, 100kb
  app.use('/api/ventas/:id/comprobantes', express.json({ limit: '3mb' }))
  app.use('/api/pedidos/:id/pagos', express.json({ limit: '3mb' }))
  app.use(express.json({ limit: '100kb' }))

  app.get('/health', (_q, res) => res.json({ status: 'ok' })) // sin detalles internos

  // Estado de la base: solo "ok" o no, sin detalles internos (el error queda en el log del servidor)
  const limiteSalud = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false })
  app.get('/health/db', limiteSalud, async (_q, res) => {
    if (!c.db) return res.status(503).json({ status: 'sin_base', persistencia: 'memoria' })
    const ok = await c.db.verificar()
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'error' })
  })

  const limiteLogin = rateLimit({ windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false })
  app.use('/api/auth', limiteLogin, authRouter(c.auth))

  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }))
  app.use('/api', requireAuth(c.tokenService)) // todo lo de abajo exige JWT

  app.get('/api/catalogos/clientes', async (_q, res) => res.json(await c.catalogoClientes.listar()))
  app.get('/api/catalogos/productos', async (_q, res) => res.json(await c.catalogoProductos.listar()))
  app.get('/api/catalogos/unidades', async (_q, res, next) => c.catalogoRepository.unidades().then((d) => res.json(d), next))
  app.get('/api/catalogos/franjas', async (_q, res, next) => c.catalogoRepository.franjas().then((d) => res.json(d), next))
  app.use('/api/categorias', categoriasRouter(c.categorias))
  app.use('/api/proveedores', proveedoresRouter(c.proveedores))
  app.use('/api/insumos', insumosRouter(c.insumos))
  app.use('/api/compras', comprasRouter(c.compras))
  app.use('/api/produccion', produccionRouter(c.produccion))
  app.use('/api/clientes', clientesRouter(c.clientes))
  app.use('/api/ventas', ventasRouter(c.ventas))
  app.use('/api/pedidos', pedidosRouter(c.pedidos))
  app.use('/api/productos', productosRouter(c.productos))

  app.use((_q, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Ruta no encontrada' }))
  app.use(errorHandler)
  return app
}
