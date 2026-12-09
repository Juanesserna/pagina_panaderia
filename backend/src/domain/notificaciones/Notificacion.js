// Notificaciones del panel (tb_notificaciones). El tipo dice QUÉ pasó; el módulo sale del registro al
// que apunta (idVenta, idInsumo, idProducto, idOrden, idCompra). Reglas acordadas:
//  · NUEVA_VENTA: solo compras de la página · COMPROBANTE_PAGO: solo el que sube el cliente en Mis pedidos
//  · ORDEN_CREADA: órdenes de un pedido y automáticas · ORDEN_TERMINADA: todas
//  · STOCK_BAJO / AGOTADO (insumos y productos) y LOTE_POR_VENCER / LOTE_VENCIDO: avisan una vez mientras
//    la condición siga; si se corrige y vuelve a pasar, avisan de nuevo.
//  · Cada usuario ve las de los módulos a los que tiene acceso y marca sus propias leídas.
import { hoyColombia } from '../compras/Compra.js'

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

// Un lote avisa "por vencer" cuando le quedan menos de estos días
export const DIAS_AVISO_VENCIMIENTO = 4
// Las notificaciones de más de estos días que alguien ya leyó se borran
export const DIAS_RETENCION = 30

// Módulo (permiso) del que depende cada notificación, según el registro al que apunta
const MODULOS = [
  ['idVenta', 'Ventas'], ['idInsumo', 'Insumos'], ['idProducto', 'Productos'], ['idOrden', 'Producción'], ['idCompra', 'Compras'],
]
export const moduloDe = (n) => MODULOS.find(([campo]) => n[campo] != null)?.[1] ?? null

// Necesita "Ver notificaciones" y algún permiso sobre el módulo de la notificación
export const puedeVer = (permisos, n) =>
  Boolean(permisos?.Notificaciones?.includes('Ver notificaciones')) && (permisos?.[moduloDe(n)]?.length ?? 0) > 0

// Días que faltan para "yyyy-mm-dd" (negativo si ya pasó), contados en días de Colombia
export const diasHasta = (fecha, hoy) => Math.round((Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000)
const fechaCorta = (fecha) => fecha.split('-').reverse().join('/')
const conUnidad = (n, unidad) => `${n}${unidad ? ` ${unidad}` : ''}`

// Insumo activo: agotado (solo si ya se compró alguna vez) o stock bajo, y por lote con existencias:
// vencido o por vencer. Cada alerta trae su clave (la condición que se mantiene).
export function alertasDeInsumo(insumo, ahora = new Date()) {
  if (insumo.activo === false) return []
  const alertas = []
  const lotes = insumo.lotes ?? []
  const yaSeCompro = lotes.some((l) => !l.anulado)
  if (insumo.stockActual <= 0) {
    if (yaSeCompro) alertas.push({ clave: `insumo-agotado-${insumo.id}`, tipo: TIPO.AGOTADO, idInsumo: insumo.id, descripcion: `${insumo.nombre} se agotó.` })
  } else if (insumo.stockActual <= insumo.stockMinimo) {
    alertas.push({
      clave: `insumo-bajo-${insumo.id}`, tipo: TIPO.STOCK_BAJO, idInsumo: insumo.id,
      descripcion: `${insumo.nombre} tiene ${conUnidad(insumo.stockActual, insumo.unidad)}; el mínimo es ${conUnidad(insumo.stockMinimo, insumo.unidad)}.`,
    })
  }
  const hoy = hoyColombia(ahora)
  for (const lote of lotes) {
    if (lote.anulado || !(lote.cantidadDisponible > 0) || !lote.fechaVencimiento) continue
    const dias = diasHasta(lote.fechaVencimiento, hoy)
    if (dias < 0) {
      alertas.push({
        clave: `lote-vencido-${lote.id}`, tipo: TIPO.LOTE_VENCIDO, idInsumo: insumo.id,
        descripcion: `El lote ${lote.codigoLote} de ${insumo.nombre} venció el ${fechaCorta(lote.fechaVencimiento)} y aún tiene ${conUnidad(lote.cantidadDisponible, insumo.unidad)}.`,
      })
    } else if (dias < DIAS_AVISO_VENCIMIENTO) {
      alertas.push({
        clave: `lote-por-vencer-${lote.id}`, tipo: TIPO.LOTE_POR_VENCER, idInsumo: insumo.id,
        descripcion: `El lote ${lote.codigoLote} de ${insumo.nombre} vence ${dias === 0 ? 'hoy' : `en ${dias} ${dias === 1 ? 'día' : 'días'}`} (${fechaCorta(lote.fechaVencimiento)}).`,
      })
    }
  }
  return alertas
}

// Producto activo a la venta: agotado o stock bajo (los intermedios y los inactivos no avisan)
export function alertasDeProducto(p) {
  if (p.estado === 'INACTIVO' || !p.esVendible) return []
  const stock = Number(p.stock) || 0
  const minimo = Number(p.stockMinimo) || 0
  if (stock <= 0) return [{ clave: `producto-agotado-${p.id}`, tipo: TIPO.AGOTADO, idProducto: p.id, descripcion: `${p.nombre} se agotó.` }]
  if (minimo > 0 && stock <= minimo) {
    return [{
      clave: `producto-bajo-${p.id}`, tipo: TIPO.STOCK_BAJO, idProducto: p.id,
      descripcion: `${p.nombre} tiene ${conUnidad(stock, p.unidadMedida)}; el mínimo es ${conUnidad(minimo, p.unidadMedida)}.`,
    }]
  }
  return []
}
