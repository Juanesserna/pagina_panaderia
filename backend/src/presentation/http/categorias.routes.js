import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede, requirePermiso } from './auth.middleware.js'
import { MAX_NOMBRE_CATEGORIA, TIPOS_CATEGORIA } from '../../domain/categorias/Categoria.js'

// API de categorías. Respuesta: { id, nombre, tipo: 'producto'|'insumo'|'ambos', activa, urlImagen, productos, insumos }
const idParam = z.object({ id: z.coerce.number().int().positive() })

const datos = {
  nombre: z.string().max(MAX_NOMBRE_CATEGORIA + 20),
  tipo: z.enum(TIPOS_CATEGORIA),
  urlImagen: z.string().max(500).nullable(),
  activa: z.boolean(),
}

const crearBody = z.object({ ...datos, urlImagen: datos.urlImagen.optional(), activa: datos.activa.default(true) }).strict()
const actualizarBody = z.object(datos).partial().strict()
const estadoBody = z.object({ activa: z.boolean() }).strict()

export function categoriasRouter(casos) {
  const r = Router()
  const ver = requirePermiso(['Categorías', 'Buscar'], ['Insumos', 'Buscar'], ['Productos', 'Buscar'], ['Compras', 'Crear'])
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', puede('Categorías', 'Crear'), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  r.put('/:id', puede('Categorías', 'Editar'), validar(idParam, 'params'), validar(actualizarBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  r.patch('/:id/estado', puede('Categorías', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body.activa))
  }))

  r.delete('/:id', puede('Categorías', 'Eliminar'), validar(idParam, 'params'), wrap(async (req, res) => {
    await casos.eliminar(req.params.id)
    res.status(204).send()
  }))

  return r
}
