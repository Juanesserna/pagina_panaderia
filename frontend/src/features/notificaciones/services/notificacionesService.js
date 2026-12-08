// Acceso a datos de las notificaciones del panel (tb_notificaciones).
// HOY: almacén en memoria (se pierde al recargar). MAÑANA: el backend las crea y aquí solo se
// consultan y se marcan como leídas; las pantallas no cambian.
//
// De dónde salen:
//  - Eventos: otros servicios llaman a notificar() (ej: una compra hecha en la página).
//  - Condiciones: stock bajo/agotado y lotes vencidos/por vencer se revisan periódicamente.
//    Cada condición avisa una sola vez mientras siga vigente; si se corrige y vuelve a pasar, avisa de nuevo.
//  - Producción: se observan las órdenes (nueva orden, orden terminada).
import { crearAlmacen } from '@shared/utils/crearAlmacen'
import { fetchInsumos } from '@features/insumos/services/insumosService'
import { productosApi } from '@features/productos/api/productosApi'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { INTERVALO_REVISION_MS, TIPO } from '../constants/notificaciones.constants'
import { alertasDeInsumo, alertasDeProducto } from '../utils/notificacionesHelpers'

// Notificación: { id, tipo, descripcion, fecha (ISO), leida, idVenta | idInsumo | idProducto | idOrden | idCompra }
const almacen = crearAlmacen([])
let siguienteId = 1

// Claves de las condiciones que ya avisaron y siguen vigentes, por origen
const clavesVigentes = { insumos: new Set(), productos: new Set() }

function agregar({ tipo, descripcion, ...referencias }) {
  const notificacion = { id: siguienteId++, tipo, descripcion, fecha: new Date().toISOString(), leida: false, ...referencias }
  almacen.actualizar((prev) => [notificacion, ...prev])
  return notificacion
}

// Avisa solo las alertas nuevas y "olvida" las que dejaron de cumplirse
function sincronizarAlertas(origen, alertas) {
  const vigentes = clavesVigentes[origen]
  const actuales = new Set(alertas.map((a) => a.clave))
  for (const { clave, ...alerta } of alertas) {
    if (!vigentes.has(clave)) agregar(alerta)
  }
  clavesVigentes[origen] = actuales
}

async function revisarInsumos() {
  // Los insumos llegan del backend con su unidad, stock (calculado con los lotes) y lotes
  const insumos = await fetchInsumos()
  sincronizarAlertas('insumos', insumos.flatMap((i) => alertasDeInsumo(i, { unidad: i.unidad })))
}

async function revisarProductos() {
  const productos = []
  let pagina = 1
  let totalPaginas
  do {
    const respuesta = await productosApi.obtenerProductos({ pagina, limite: 50 })
    productos.push(...(respuesta.datos || []))
    totalPaginas = respuesta.totalPaginas || 1
    pagina += 1
  } while (pagina <= totalPaginas)
  sincronizarAlertas('productos', productos.flatMap(alertasDeProducto))
}

// Revisa stock y vencimientos. Si una fuente falla (ej: backend apagado) se ignora hasta la próxima revisión.
async function revisarInventario() {
  await Promise.allSettled([revisarInsumos(), revisarProductos()])
}

// "Orden creada" solo avisa las órdenes de un pedido y las automáticas: las manuales sueltas
// las crea el mismo usuario en Producción. "Orden terminada" avisa todas.
const avisaCreacion = (orden) => Boolean(orden.ventaId) || orden.producto === 'Automatica'

function descripcionOrdenCreada(orden) {
  const productos = orden.items?.length ?? 0
  const cuantos = `${productos} ${productos === 1 ? 'producto' : 'productos'}`
  if (orden.ventaId) return `Orden ${orden.id} con ${cuantos} para el pedido ${orden.ventaId}.`
  return `Se generó la orden automática ${orden.id} con ${cuantos}.`
}

// Nueva orden y orden terminada: compara cada cambio de las órdenes con el estado anterior.
// La primera carga desde el backend solo toma la foto inicial: esas órdenes no son nuevas.
function escucharProduccion() {
  const foto = () => new Map(ordenesService.obtener().map((o) => [o.id, o.estado]))
  let estados = ordenesService.cargada() ? foto() : null
  return ordenesService.suscribir(() => {
    const ordenes = ordenesService.obtener()
    if (!estados) {
      estados = foto()
      return
    }
    for (const orden of ordenes) {
      const anterior = estados.get(orden.id)
      if (anterior === undefined) {
        if (avisaCreacion(orden)) agregar({ tipo: TIPO.ORDEN_CREADA, idOrden: orden.id, descripcion: descripcionOrdenCreada(orden) })
      } else if (orden.estado === 'completado' && anterior !== 'completado') {
        agregar({ tipo: TIPO.ORDEN_TERMINADA, idOrden: orden.id, descripcion: `La orden ${orden.id} terminó; sus productos están listos.` })
      }
    }
    estados = new Map(ordenes.map((o) => [o.id, o.estado]))
  })
}

// El monitoreo corre una sola vez aunque varios componentes lo pidan
let usuarios = 0
let detener = null

export const notificacionesService = {
  listar: () => almacen.obtener(),
  suscribir: almacen.suscribir,

  // Para eventos de otros módulos: notificar({ tipo, descripcion, idVenta })
  notificar: agregar,

  marcarLeida: (id, leida = true) => almacen.actualizar((prev) => prev.map((n) => (n.id === id ? { ...n, leida } : n))),
  marcarTodasLeidas: () => almacen.actualizar((prev) => prev.map((n) => (n.leida ? n : { ...n, leida: true }))),

  revisarInventario,

  // Arranca la revisión periódica y la escucha de producción; devuelve la función para detenerla.
  iniciarMonitoreo: () => {
    usuarios += 1
    if (usuarios === 1) {
      // Las órdenes también se vuelven a pedir: así se notan las automáticas que genera el backend
      const revisar = () => {
        revisarInventario()
        ordenesService.cargar()
      }
      const dejarDeEscuchar = escucharProduccion()
      revisar()
      const intervalo = setInterval(revisar, INTERVALO_REVISION_MS)
      detener = () => {
        clearInterval(intervalo)
        dejarDeEscuchar()
      }
    }
    return () => {
      usuarios -= 1
      if (usuarios === 0) detener?.()
    }
  },
}
