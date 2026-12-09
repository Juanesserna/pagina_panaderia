// Catálogo público de la tienda (/api/tienda/productos): no pide sesión.
// El backend ya devuelve solo lo que se puede comprar (activo, con stock, vendible y hecho en la panadería).
// Respuesta: [{ id, nombre, idCategoria, categoria, precio, imagen, unidadMedida }]
import { http } from '@shared/api/http'

export const tiendaService = {
  obtenerProductos: () => http.get('/tienda/productos'),
}
