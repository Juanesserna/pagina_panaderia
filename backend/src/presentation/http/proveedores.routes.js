import { Router } from 'express'
import { z } from 'zod'
import { validar } from './validar.js'
import { puede, requirePermiso } from './auth.middleware.js'

// API de proveedores.
// Respuesta: { id, nombre, nit, nombreContacto, telefono, email, direccion, activo, compras }
const idParam = z.object({ id: z.coerce.number().int().positive() })

// Longitudes y formato los revisa el dominio; aquí solo tipos y un tope generoso
const texto = z.string().max(300)
const datos = {
  nombre: texto,
  nit: texto,
  nombreContacto: texto,
  telefono: texto,
  email: texto,
  direccion: texto,
  activo: z.boolean(),
}

const crearBody = z.object({ ...datos, activo: datos.activo.default(true) }).strict()
const actualizarBody = z.object(datos).partial().strict()
const estadoBody = z.object({ activo: z.boolean() }).strict()

export function proveedoresRouter(casos) {
  const r = Router()
  const ver = requirePermiso(['Proveedores', 'Buscar'], ['Compras', 'Buscar'])
  const wrap = (fn) => (req, res, next) => fn(req, res).catch(next)

  r.get('/', ver, wrap(async (_req, res) => res.json(await casos.listar())))

  r.get('/:id', ver, validar(idParam, 'params'), wrap(async (req, res) => res.json(await casos.obtener(req.params.id))))

  r.post('/', requirePermiso(['Proveedores', 'Crear'], ['Compras', 'Crear']), validar(crearBody), wrap(async (req, res) => {
    res.status(201).json(await casos.crear(req.body))
  }))

  r.put('/:id', puede('Proveedores', 'Editar'), validar(idParam, 'params'), validar(actualizarBody), wrap(async (req, res) => {
    res.json(await casos.actualizar(req.params.id, req.body))
  }))

  r.patch('/:id/estado', puede('Proveedores', 'Cambiar estado'), validar(idParam, 'params'), validar(estadoBody), wrap(async (req, res) => {
    res.json(await casos.cambiarEstado(req.params.id, req.body.activo))
  }))

  r.delete('/:id', puede('Proveedores', 'Eliminar'), validar(idParam, 'params'), wrap(async (req, res) => {
    await casos.eliminar(req.params.id)
    res.status(204).send()
  }))

  return r
}
