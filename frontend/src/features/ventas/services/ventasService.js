// Única puerta de acceso a los datos de "ventas".
// HOY: lee los mocks (síncrono). MAÑANA: llamará a la API (async) y los hooks
// agregarán estados de carga/error. Ningún hook ni componente debe importar ../mocks directamente.
//
// Las ventas viven en un almacén compartido: así una compra hecha en la página (checkout) aparece
// al instante en "Mis pedidos" del cliente y en el módulo Ventas del panel.
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import {
  initialVentas,
  usuarioAutenticado,
  catalogoClientes,
  catalogoPanaderia,
  obtenerProductosVenta,
} from '../mocks/ventasMockData'
import { notificacionesService } from '@features/notificaciones/services/notificacionesService'
import { TIPO } from '@features/notificaciones/constants/notificaciones.constants'
import { fechaHoyFormateada, horaActualFormateada, siguienteIdVenta } from '../utils/ventasHelpers'

const almacen = crearAlmacen(initialVentas)
// Comprobantes de pago: { id, idVenta, slot, fecha, urlComprobante }
const almacenAbonos = crearAlmacen([])

export const ventasService = {
  listarVentas: () => almacen.obtener(),
  suscribir: almacen.suscribir,
  actualizarVentas: almacen.actualizar,

  listarClientes: () => catalogoClientes,
  listarProductos: () => catalogoPanaderia,
  // TODO: debe venir de features/auth
  obtenerUsuarioActual: () => usuarioAutenticado,
  obtenerDetalleVenta: (venta) => obtenerProductosVenta(venta),

  // ---------- Compras del cliente en la página ----------

  // Ventas de un cliente (por su documento), para "Mis pedidos"
  listarVentasDeCliente: (nit) => almacen.obtener().filter((v) => v.nit === nit),

  // Compra hecha desde el checkout: canal "pagina", pago único por transferencia.
  // Queda "pendiente" hasta que el cliente suba el comprobante y la panadería lo confirme.
  // items: [{ idProducto, nombre, precio, cantidad }]
  crearVentaPagina: ({ cliente, items }) => {
    const venta = {
      id: siguienteIdVenta(almacen.obtener()),
      usuario: cliente.nombre,
      nit: cliente.nit,
      origen: 'pagina',
      canal: 'pagina',
      pagoUnico: true,
      metodo: 'transferencia',
      estado: 'pendiente',
      items: items.map((i) => ({ idProducto: i.idProducto, nombre: i.nombre, precio: i.precio, cantidad: i.cantidad })),
      productos: items.reduce((suma, i) => suma + i.cantidad, 0),
      total: items.reduce((suma, i) => suma + i.precio * i.cantidad, 0),
      fecha: fechaHoyFormateada(),
      hora: horaActualFormateada(),
    }
    almacen.actualizar((prev) => [venta, ...prev])
    notificacionesService.notificar({
      tipo: TIPO.NUEVA_VENTA,
      idVenta: venta.id,
      descripcion: `${cliente.nombre} compró ${venta.productos} ${venta.productos === 1 ? 'producto' : 'productos'} por $${venta.total.toLocaleString('es-CO')} (venta ${venta.id}). Espera el comprobante de la transferencia.`,
    })
    return venta
  },

  // ---------- Comprobantes de pago ----------

  listarAbonos: () => almacenAbonos.obtener(),
  suscribirAbonos: almacenAbonos.suscribir,

  // Guarda (o reemplaza) el comprobante de un slot de la venta.
  // porCliente: lo subió el cliente desde "Mis pedidos" → se avisa al panel para que lo revise.
  registrarComprobante: (idVenta, slot, urlComprobante, { porCliente = false } = {}) => {
    const abono = { id: `AB-${idVenta}-${slot}`, idVenta, slot, fecha: fechaHoyFormateada(), urlComprobante }
    almacenAbonos.actualizar((prev) => [...prev.filter((a) => !(a.idVenta === idVenta && a.slot === slot)), abono])
    if (porCliente) {
      const venta = almacen.obtener().find((v) => v.id === idVenta)
      notificacionesService.notificar({
        tipo: TIPO.COMPROBANTE_PAGO,
        idVenta,
        descripcion: `${venta?.usuario ?? 'Un cliente'} subió el comprobante de la venta ${idVenta}. Revísalo para confirmar el pago.`,
      })
    }
    return abono
  },
}
