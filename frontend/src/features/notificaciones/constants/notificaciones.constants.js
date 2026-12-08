import { ROUTES } from '@app/router/routes'
import { DIAS_LOTE_POR_VENCER } from '@features/insumos/constants/insumos.constants'

// Tipos de notificación (columna "tipo" de tb_notificaciones; serán los valores de su CHECK).
// El tipo dice QUÉ pasó; el módulo sale del registro al que apunta (id_insumo, id_producto, id_venta…),
// así "Stock bajo" o "Agotado" sirven tanto para insumos como para productos.
// Reglas acordadas:
//  - NUEVA_VENTA: solo compras hechas en la página (no ventas físicas).
//  - COMPROBANTE_PAGO: solo cuando el cliente lo sube desde Mis pedidos.
//  - ORDEN_CREADA: solo órdenes de un pedido y órdenes automáticas.
//  - ORDEN_TERMINADA: todas las órdenes.
export const TIPO = Object.freeze({
  STOCK_BAJO: 'STOCK_BAJO',
  AGOTADO: 'AGOTADO',
  LOTE_POR_VENCER: 'LOTE_POR_VENCER',
  LOTE_VENCIDO: 'LOTE_VENCIDO',
  NUEVA_VENTA: 'NUEVA_VENTA',
  COMPROBANTE_PAGO: 'COMPROBANTE_PAGO',
  ORDEN_CREADA: 'ORDEN_CREADA',
  ORDEN_TERMINADA: 'ORDEN_TERMINADA',
})

// titulo: cómo se muestra el tipo · variant: color de StatusBadge
export const TIPOS_INFO = {
  [TIPO.STOCK_BAJO]: { titulo: 'Stock bajo', variant: 'warning' },
  [TIPO.AGOTADO]: { titulo: 'Agotado', variant: 'danger' },
  [TIPO.LOTE_POR_VENCER]: { titulo: 'Lote por vencer', variant: 'warning' },
  [TIPO.LOTE_VENCIDO]: { titulo: 'Lote vencido', variant: 'danger' },
  [TIPO.NUEVA_VENTA]: { titulo: 'Nueva venta', variant: 'info' },
  [TIPO.COMPROBANTE_PAGO]: { titulo: 'Comprobante de pago', variant: 'success' },
  [TIPO.ORDEN_CREADA]: { titulo: 'Orden creada', variant: 'process' },
  [TIPO.ORDEN_TERMINADA]: { titulo: 'Orden terminada', variant: 'success' },
}

// Módulo según el registro al que apunta la notificación (las FK de tb_notificaciones)
export const MODULOS = [
  { campo: 'idVenta', nombre: 'Ventas', ruta: ROUTES.VENTAS },
  { campo: 'idInsumo', nombre: 'Insumos', ruta: ROUTES.INSUMOS },
  { campo: 'idProducto', nombre: 'Productos', ruta: ROUTES.PRODUCTOS },
  { campo: 'idOrden', nombre: 'Producción', ruta: ROUTES.PRODUCCION },
  { campo: 'idCompra', nombre: 'Compras', ruta: ROUTES.COMPRAS },
]

// Un lote avisa "por vencer" cuando le quedan menos de estos días (la misma regla que pinta el lote en amarillo)
export const DIAS_AVISO_VENCIMIENTO = DIAS_LOTE_POR_VENCER

// Cada cuánto se revisan el stock y los vencimientos mientras el panel está abierto
export const INTERVALO_REVISION_MS = 60_000

// Cuántas muestra la campana (las demás están en la página de notificaciones)
export const MAX_EN_CAMPANA = 6

export const PAGE_SIZE = 10

export const estadoLecturaOptions = [
  { value: '', label: 'Todas' },
  { value: 'no-leidas', label: 'No leídas' },
  { value: 'leidas', label: 'Leídas' },
]

export const tipoOptions = [{ value: '', label: 'Todos los tipos' }, ...Object.entries(TIPOS_INFO).map(([value, t]) => ({ value, label: t.titulo }))]

export const moduloOptions = [{ value: '', label: 'Todos los módulos' }, ...MODULOS.map((m) => ({ value: m.nombre, label: m.nombre }))]
