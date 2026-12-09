// Tienda con cuenta de cliente (fase 4.9c): comprar y "Mis pedidos" contra /api/mis-pedidos.
//   · crearPedido(items del carrito) → la venta creada (canal página, pago por transferencia)
//   · listarMisPedidos() · obtenerMiPedido(id) (con enlace al comprobante)
//   · subirComprobante(id, dataUrl) → solo mientras el pedido está pendiente
// El backend pone el precio y descuenta el stock; si no alcanza responde 409 con lo disponible.
import { http } from '@shared/api/http'

export const crearPedido = (items) =>
  http.post('/mis-pedidos', { items: items.map((i) => ({ idProducto: i.id, cantidad: i.qty })) })

export const listarMisPedidos = () => http.get('/mis-pedidos')
export const obtenerMiPedido = (id) => http.get(`/mis-pedidos/${id}`)
export const subirComprobante = (id, imagen) => http.put(`/mis-pedidos/${id}/comprobante`, { imagen })

// 409 por stock: details = [{ idProducto, nombre, pedido, disponible }] → mensaje para el cliente
export function mensajeSinStock(error) {
  if (error?.status !== 409 || !Array.isArray(error.details) || !error.details[0]?.nombre) return null
  const partes = error.details.map((f) => (f.disponible > 0
    ? `de ${f.nombre} solo quedan ${f.disponible}`
    : `${f.nombre} se agotó`))
  return `No alcanzamos a cubrir tu pedido: ${partes.join('; ')}. Ajusta las cantidades para continuar.`
}
