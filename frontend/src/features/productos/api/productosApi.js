// Productos en el backend (/api/productos). Traduce entre la API y lo que usan las pantallas:
//   API:      { id, nombre, idCategoria, categoria, tipo, esVendible, precio, stock, stockMinimo,
//               cantMinimaProduccion, cantMaximaProduccion, estado: 'ACTIVO'|'INACTIVO'|'AGOTADO'|'STOCK_BAJO',
//               activo, imagen, receta, unidadMedida, requiereProduccion, tiempoProduccion,
//               produccionAutomatica, horariosProduccion }
//   Pantalla: lo mismo, más precioVenta e imagenUrl, y el estado en texto ('Activo', 'Stock bajo'...).
// El stock no se envía: nace en 0 y lo mueven Producción y Ventas.
// Si algo falla lanza un ApiError con el mensaje del servidor.
import { http } from '@shared/api/http'
import { ESTADOS_CALCULADOS, estadoDesdeApi, estadoHaciaApi } from './estadoProducto'

// Construye el cuerpo para el backend solo con los campos presentes (sirve para crear y para editar parcial)
const soloCamposSchema = (d) => {
  const body = {}
  if (d.nombre !== undefined) body.nombre = String(d.nombre).trim()
  if (d.idCategoria !== undefined && d.idCategoria !== '') body.idCategoria = Number(d.idCategoria)
  if (d.tipo !== undefined) body.tipo = d.tipo
  if (d.esVendible !== undefined) body.esVendible = d.esVendible
  const precio = d.precioVenta ?? d.precio
  if (precio !== undefined) body.precio = Number(precio) || 0
  if (d.stockMinimo !== undefined) body.stockMinimo = Number(d.stockMinimo) || 0
  if (d.cantMinimaProduccion !== undefined) body.cantMinimaProduccion = Number(d.cantMinimaProduccion) || 1
  if (d.cantMaximaProduccion !== undefined) body.cantMaximaProduccion = Number(d.cantMaximaProduccion) || 1
  // El toggle del formulario es "activo" (boolean); "Agotado" y "Stock bajo" no se guardan, se calculan en el backend
  if (d.activo !== undefined) {
    body.estado = d.activo ? 'ACTIVO' : 'INACTIVO'
  } else if (d.estado !== undefined && !ESTADOS_CALCULADOS.includes(d.estado)) {
    body.estado = estadoHaciaApi(d.estado)
  }
  if (d.receta !== undefined) body.receta = d.receta
  if (d.unidadMedida !== undefined) body.unidadMedida = d.unidadMedida
  if (d.requiereProduccion !== undefined) body.requiereProduccion = Boolean(d.requiereProduccion)
  if (d.tiempoProduccion !== undefined) body.tiempoProduccion = d.tiempoProduccion
  if (d.produccionAutomatica !== undefined) body.produccionAutomatica = Boolean(d.produccionAutomatica)
  if (d.horariosProduccion !== undefined) body.horariosProduccion = d.horariosProduccion
  const imagen = d.imagen ?? d.imagenUrl
  if (imagen && /^https?:\/\//.test(imagen)) body.imagen = imagen
  return body
}

const mapearProductoLeido = (p) => ({
  ...p,
  precioVenta: p.precio,
  imagenUrl: p.imagen,
  estado: estadoDesdeApi(p.estado),
})

export const productosApi = {
  // filtros.categoria es el id de la categoría
  async obtenerProductos(filtros = {}) {
    // Solo se envían los filtros con valor; el estado se traduce al formato del backend
    const parametros = new URLSearchParams()
    if (filtros.buscar) parametros.set('buscar', filtros.buscar)
    if (filtros.categoria) parametros.set('idCategoria', String(filtros.categoria))
    if (filtros.estado) parametros.set('estado', estadoHaciaApi(filtros.estado))
    if (filtros.tipo) parametros.set('tipo', filtros.tipo)
    if (filtros.esVendible !== '' && filtros.esVendible != null) {
      parametros.set('esVendible', String(filtros.esVendible))
    }
    parametros.set('pagina', String(filtros.pagina || 1))
    parametros.set('limite', String(filtros.limite || 10))
    const data = await http.get(`/productos?${parametros}`)
    return { ...data, datos: (data.items ?? []).map(mapearProductoLeido) }
  },

  async obtenerProducto(id) {
    return mapearProductoLeido(await http.get(`/productos/${id}`))
  },

  async crearProducto(datosProducto) {
    return mapearProductoLeido(await http.post('/productos', soloCamposSchema(datosProducto)))
  },

  async actualizarProducto(id, datosProducto) {
    return mapearProductoLeido(await http.put(`/productos/${id}`, soloCamposSchema(datosProducto)))
  },

  async eliminarProducto(id) {
    await http.delete(`/productos/${id}`)
    return true
  },

  async cambiarEstado(id, estado) {
    return mapearProductoLeido(await http.patch(`/productos/${id}/estado`, { estado: estadoHaciaApi(estado) }))
  },
}
