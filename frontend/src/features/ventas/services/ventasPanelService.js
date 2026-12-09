// Puerta de acceso del panel a las ventas (API /ventas) y a los clientes (API /clientes).
// Guarda la última lista recibida en un almacén suscribible: la página la lee con useSyncExternalStore
// y cada operación reemplaza en él la venta que devuelve el backend.
// Las compras de la página llegan aquí también; el cliente las hace desde la tienda (misPedidosService).
import { http } from '@shared/api/http'
import { crearAlmacen } from '@shared/utils/crearAlmacen'

const almacen = crearAlmacen([])
let cargaEnCamino = null

// Fecha y hora de Colombia, en el formato que usan las pantallas (DD/MM/AAAA y HH:mm)
const ZONA = 'America/Bogota'
const formatoFecha = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' })
const formatoHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const fecha = (iso) => (iso ? formatoFecha.format(new Date(iso)) : '')
const hora = (iso) => (iso ? formatoHora.format(new Date(iso)) : '')

// Venta del backend → forma que usan las pantallas
export const aVentaUI = (v) => ({
  id: v.id,
  canal: v.canal,
  origen: v.canal,
  estado: v.estado,
  metodo: v.metodo,
  pagoUnico: v.pagoUnico,
  pagosPermitidos: v.pagosPermitidos,
  idCliente: v.cliente.id,
  usuario: v.cliente.nombre,
  cliente: v.cliente.nombre,
  nit: v.cliente.generico ? 'NN' : v.cliente.numeroDocumento,
  fecha: fecha(v.fecha),
  hora: hora(v.fecha),
  items: v.items.map((i) => ({ idProducto: i.idProducto, nombre: i.nombre, cantidad: i.cantidad, precio: i.precioUnitario })),
  productos: v.productos,
  total: v.total,
  // En el listado solo { slot, fecha }; en el detalle además la url (enlace que vence en minutos)
  comprobantes: v.comprobantes.map((c) => ({ slot: c.slot, fecha: fecha(c.fecha), urlComprobante: c.url ?? null })),
  historial: v.historial.map((h) => ({ estado: h.estado, fecha: `${fecha(h.fecha)} ${hora(h.fecha)}`, motivo: h.motivo })),
  // Quien la registró: { id, nombre } en las del panel; null en las de la página y en las antiguas
  empleado: v.empleado ?? null,
})

// En la lista se guarda sin enlaces: vencen, así que solo se piden al abrir los pagos
const sinEnlaces = (venta) => ({ ...venta, comprobantes: venta.comprobantes.map((c) => ({ ...c, urlComprobante: null })) })

const guardarEnLista = (venta) =>
  almacen.actualizar((prev) =>
    prev.some((v) => v.id === venta.id) ? prev.map((v) => (v.id === venta.id ? sinEnlaces(venta) : v)) : [sinEnlaces(venta), ...prev]
  )

// Ejecuta la llamada y devuelve { ok, venta?, error? } con el mensaje del backend
async function operar(llamada) {
  try {
    const venta = aVentaUI(await llamada())
    guardarEnLista(venta)
    return { ok: true, venta }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

const aCliente = (c) => ({ ...c, nit: c.generico ? 'NN' : c.numeroDocumento })

export const ventasPanelService = {
  listar: () => almacen.obtener(),
  suscribir: almacen.suscribir,

  cargar() {
    cargaEnCamino ??= http
      .get('/ventas')
      .then((lista) => {
        almacen.actualizar(lista.map(aVentaUI))
        return { ok: true }
      })
      .catch((error) => ({ ok: false, error: error.message }))
      .finally(() => {
        cargaEnCamino = null
      })
    return cargaEnCamino
  },

  // Detalle con los enlaces de los comprobantes. null si no existe.
  obtener: (id) => http.get(`/ventas/${encodeURIComponent(id)}`).then(aVentaUI).catch(() => null),

  // Venta presencial. items: [{ idProducto, cantidad }]; sin idCliente → cliente genérico
  crear: ({ idCliente, metodo, items }) => operar(() => http.post('/ventas', { idCliente: idCliente ?? undefined, metodo, items })),

  // Anular pide la contraseña del administrador
  cambiarEstado: (id, { estado, password, motivo }) =>
    operar(() => http.patch(`/ventas/${id}/estado`, { estado, password: password || undefined, motivo: motivo || undefined })),

  // imagen: data URL (png, jpg o webp de hasta 2 MB)
  subirComprobante: (id, slot, imagen) => operar(() => http.put(`/ventas/${id}/comprobantes/${slot}`, { imagen })),

  // Productos que se pueden vender, con su stock actual
  catalogo: () => http.get('/ventas/catalogo'),

  buscarClientes: async (texto) =>
    (await http.get(`/clientes?${new URLSearchParams({ buscar: texto.slice(0, 120), limite: '20' })}`)).map(aCliente),

  async crearCliente({ nombre, tipoDocumento, numeroDocumento }) {
    try {
      return { ok: true, cliente: aCliente(await http.post('/clientes', { nombre, tipoDocumento, numeroDocumento })) }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  },
}
