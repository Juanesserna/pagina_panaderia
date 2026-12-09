// Puerta de acceso a los pedidos (API /pedidos). Guarda la última lista recibida en un almacén suscribible:
// la página la lee con useSyncExternalStore y cada operación reemplaza en él el pedido que devuelve el backend.
// Los clientes se buscan y crean con el servicio de Ventas (mismo /clientes).
import { http } from '@shared/api/http'
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import { ordenesService } from '@features/produccion/services/ordenesService'

const almacen = crearAlmacen([])
let cargaEnCamino = null

// Fecha y hora de Colombia, en el formato que usan las pantallas (DD/MM/AAAA y HH:mm)
const ZONA = 'America/Bogota'
const formatoFecha = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' })
const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const fecha = (iso) => (iso ? formatoFecha.format(new Date(iso)) : '')
const hora = (iso) => (iso ? formatoHora.format(new Date(iso)) : '')

// Pedido del backend → forma que usan las pantallas
const aPedidoUI = (p) => ({
  id: p.id,
  canal: p.canal,
  origen: p.canal,
  estado: p.estado,
  metodo: p.metodo,
  pagoUnico: p.pagoUnico,
  idCliente: p.cliente.id,
  usuario: p.cliente.nombre,
  cliente: p.cliente.nombre,
  nit: p.cliente.numeroDocumento,
  fecha: fecha(p.fecha),
  hora: hora(p.fecha),
  fechaEntrega: fecha(p.fechaEntrega),
  horaEntrega: hora(p.fechaEntrega),
  items: p.items.map((i) => ({ idProducto: i.idProducto, nombre: i.nombre, cantidad: i.cantidad, precio: i.precioUnitario })),
  productos: p.productos,
  total: p.total,
  // Cada comprobante cubre su parte (100 % o 50 %). En el listado no trae enlace: se pide al abrir los pagos.
  abonos: p.comprobantes.map((c) => ({
    slot: c.slot,
    fecha: `${fecha(c.fecha)} ${hora(c.fecha)}`,
    monto: p.total / p.pagosPermitidos,
    urlComprobante: c.url ?? null,
  })),
  historial: p.historial.map((h) => ({ estado: h.estado, fecha: `${fecha(h.fecha)} ${hora(h.fecha)}`, motivo: h.motivo })),
  idOrden: p.idOrden,
  // Quien lo registró: { id, nombre }; null en los registrados antes de guardarlo
  empleado: p.empleado ?? null,
})

// En la lista se guarda sin enlaces: vencen a los pocos minutos
const sinEnlaces = (pedido) => ({ ...pedido, abonos: pedido.abonos.map((a) => ({ ...a, urlComprobante: null })) })

const guardarEnLista = (pedido) =>
  almacen.actualizar((prev) =>
    prev.some((p) => p.id === pedido.id) ? prev.map((p) => (p.id === pedido.id ? sinEnlaces(pedido) : p)) : [sinEnlaces(pedido), ...prev]
  )

// Ejecuta la llamada y devuelve { ok, pedido?, error? } con el mensaje del backend
async function operar(llamada) {
  try {
    const pedido = aPedidoUI(await llamada())
    guardarEnLista(pedido)
    return { ok: true, pedido }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

export const pedidosService = {
  obtener: () => almacen.obtener(),
  suscribir: almacen.suscribir,

  cargar() {
    cargaEnCamino ??= http
      .get('/pedidos')
      .then((lista) => {
        almacen.actualizar(lista.map(aPedidoUI))
        return { ok: true }
      })
      .catch((error) => ({ ok: false, error: error.message }))
      .finally(() => {
        cargaEnCamino = null
      })
    return cargaEnCamino
  },

  // Detalle con los enlaces de los comprobantes. null si no existe.
  detalle: (id) => http.get(`/pedidos/${encodeURIComponent(id)}`).then(aPedidoUI).catch(() => null),

  // Productos que se pueden pedir (el stock es solo de referencia)
  catalogo: () => http.get('/pedidos/catalogo'),

  // items: [{ idProducto, cantidad }]; fechaEntrega: ISO
  crear: ({ idCliente, metodo, pagoUnico, fechaEntrega, items }) =>
    operar(() => http.post('/pedidos', { idCliente, metodo, pagoUnico, fechaEntrega, items })),

  // Anular pide la contraseña del administrador y cancela su orden abierta: se recargan las órdenes
  async cambiarEstado(id, { estado, password, motivo }) {
    const res = await operar(() =>
      http.patch(`/pedidos/${id}/estado`, { estado, password: password || undefined, motivo: motivo || undefined })
    )
    if (res.ok && estado === 'anulado') ordenesService.cargar()
    return res
  },

  // imagen: data URL (png, jpg o webp de hasta 2 MB)
  subirComprobante: (id, slot, imagen) => operar(() => http.put(`/pedidos/${id}/comprobantes/${slot}`, { imagen })),

  // → { ok, pedido, orden, omitidos: [{ nombre, motivo }] }
  async generarOrden(id) {
    try {
      const { pedido, orden, omitidos } = await http.post(`/pedidos/${id}/orden`)
      const ui = aPedidoUI(pedido)
      guardarEnLista(ui)
      await ordenesService.cargar()
      return { ok: true, pedido: ui, orden, omitidos }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  },
}
