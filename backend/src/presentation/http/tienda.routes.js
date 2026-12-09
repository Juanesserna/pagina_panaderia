import { Router } from 'express'

// API pública de la tienda (no pide sesión). Solo lectura.
//   GET /productos → [{ id, nombre, idCategoria, categoria, precio, imagen, unidadMedida }]
export function tiendaRouter({ listarCatalogoTienda }) {
  const r = Router()
  r.get('/productos', (_req, res, next) => {
    listarCatalogoTienda.execute().then((productos) => res.json(productos)).catch(next)
  })
  return r
}
