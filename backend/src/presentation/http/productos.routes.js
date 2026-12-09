import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede, requirePermiso } from './auth.middleware.js'
import { UNIDADES, HORARIOS, MAX_NOMBRE, MAX_PRECIO, MAX_ENTERO, MAX_CANTIDAD_FICHA } from '../../domain/productos/Producto.js'

const opt = (s) => z.preprocess((v) => (v === '' ? undefined : v), s.optional())

const ESTADOS_FILTRO = ['ACTIVO', 'INACTIVO', 'AGOTADO', 'STOCK_BAJO'] // AGOTADO y STOCK_BAJO solo existen como filtro (se calculan)
const ESTADOS_GUARDADOS = ['ACTIVO', 'INACTIVO']
const TIPOS = ['TERMINADO', 'INTERMEDIO']

const idParam = z.object({
  id: z.coerce.number().int().positive(),
})

const listarQuery = z.object({
  buscar: opt(z.string().trim().max(100)),
  idCategoria: opt(z.coerce.number().int().positive()),
  estado: opt(z.enum(ESTADOS_FILTRO)),
  tipo: opt(z.enum(TIPOS)),
  esVendible: opt(z.enum(['true', 'false'])),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(50).default(10),
}).strict()

const imagenUrl = opt(z.string().trim().max(500).refine((u) => /^https?:\/\//.test(u), { message: 'La imagen debe ser http:// o https://' }))

const entero = (min) => z.number().int().min(min).max(MAX_ENTERO)

// Una línea de receta: un insumo o un producto Intermedio, con unidad y cantidad.
// El nombre es opcional: el servidor pone el nombre real del componente.
const lineaReceta = z.object({
  origen: z.enum(['INSUMO', 'PRODUCTO']),
  idComponente: z.number().int().positive().max(MAX_ENTERO),
  nombre: z.string().trim().max(MAX_NOMBRE).optional(),
  cantidad: z.number().positive().max(MAX_CANTIDAD_FICHA),
  unidad: z.string().trim().min(1).max(20),
}).strict()

// El stock no se envía: todo producto nace en 0 y lo mueven Producción y Ventas
const crearBody = z.object({
  nombre: z.string().trim().min(1).max(MAX_NOMBRE),
  idCategoria: z.number().int().positive().max(MAX_ENTERO),
  tipo: z.enum(TIPOS).default('TERMINADO'),
  esVendible: z.boolean().default(true),
  precio: z.number().min(0).max(MAX_PRECIO).default(0),
  stockMinimo: entero(0).default(0),
  cantMinimaProduccion: entero(1).default(1),
  cantMaximaProduccion: entero(1).default(100),
  estado: z.enum(ESTADOS_GUARDADOS).default('ACTIVO'),
  receta: z.array(lineaReceta).max(100).default([]),
  imagen: imagenUrl.default(undefined),
  unidadMedida: z.enum(UNIDADES).default('und'),
  requiereProduccion: z.boolean().default(true),
  tiempoProduccion: entero(1).nullable().optional(),
  produccionAutomatica: z.boolean().default(false),
  horariosProduccion: z.array(z.enum(HORARIOS)).max(HORARIOS.length).default([]),
}).strict()

const actualizarBody = z.object({
  nombre: opt(z.string().trim().min(1).max(MAX_NOMBRE)),
  idCategoria: opt(z.number().int().positive().max(MAX_ENTERO)),
  tipo: opt(z.enum(TIPOS)), // se acepta solo para detectar intentos de cambiarlo
  esVendible: opt(z.boolean()),
  precio: opt(z.number().min(0).max(MAX_PRECIO)),
  stockMinimo: opt(entero(0)),
  cantMinimaProduccion: opt(entero(1)),
  cantMaximaProduccion: opt(entero(1)),
  estado: opt(z.enum(ESTADOS_GUARDADOS)),
  receta: opt(z.array(lineaReceta).max(100)),
  imagen: imagenUrl,
  unidadMedida: opt(z.enum(UNIDADES)),
  requiereProduccion: opt(z.boolean()),
  tiempoProduccion: entero(1).nullable().optional(),
  produccionAutomatica: opt(z.boolean()),
  horariosProduccion: opt(z.array(z.enum(HORARIOS)).max(HORARIOS.length)),
}).strict()

const cambiarEstadoBody = z.object({
  estado: z.enum(ESTADOS_GUARDADOS),
}).strict()

export function productosRouter({ crearProducto, listarProductos, obtenerProducto, actualizarProducto, cambiarEstadoProducto, eliminarProducto }) {
  const r = Router()
  const ver = requirePermiso(['Productos', 'Buscar'], ['Notificaciones', 'Ver notificaciones'])
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', ver, validar(listarQuery, 'query'), wrap(async (req, res) => {
    res.json(await listarProductos.execute(req.query))
  }))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => {
    res.json(await obtenerProducto.execute(req.params.id))
  }))

  r.post('/', puede('Productos', 'Crear'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await crearProducto.execute(req.body))
  }))

  r.put('/:id', puede('Productos', 'Editar'), validar(idParam, 'params'), validar(actualizarBody), wrap(async (req, res) => {
    res.json(await actualizarProducto.execute(req.params.id, req.body))
  }))

  r.patch('/:id/estado', puede('Productos', 'Cambiar estado'), validar(idParam, 'params'), validar(cambiarEstadoBody), wrap(async (req, res) => {
    res.json(await cambiarEstadoProducto.execute(req.params.id, req.body.estado))
  }))

  r.delete('/:id', puede('Productos', 'Eliminar'), validar(idParam, 'params'), wrap(async (req, res) => {
    await eliminarProducto.execute(req.params.id)
    res.status(204).send()
  }))

  return r
}