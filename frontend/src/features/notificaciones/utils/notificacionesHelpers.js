// Funciones puras del dominio "notificaciones": no usan React ni acceden a datos.
import { DIAS_AVISO_VENCIMIENTO, MODULOS, TIPO, TIPOS_INFO } from '../constants/notificaciones.constants'

const pad = (n) => String(n).padStart(2, '0')

// Minúsculas y sin tildes, para buscar texto
export const normalizarTexto = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

// ---------- Fechas ----------

// Días que faltan para "yyyy-mm-dd" (negativo si ya pasó). Se lee como fecha local, sin zona horaria.
export const diasHasta = (fechaISO, hoy = new Date()) => {
  if (!fechaISO) return null
  const [y, m, d] = fechaISO.split('-').map(Number)
  const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.round((new Date(y, m - 1, d) - inicioHoy) / 86_400_000)
}

// "yyyy-mm-dd" → "dd/mm/yyyy"
const fechaCorta = (fechaISO) => fechaISO.split('-').reverse().join('/')

// ISO → "hace 5 min", "hace 2 h", "ayer", "03/12/2026"
export const tiempoRelativo = (fechaISO, ahora = new Date()) => {
  const fecha = new Date(fechaISO)
  const minutos = Math.floor((ahora - fecha) / 60_000)
  if (minutos < 1) return 'ahora'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  if (horas < 48) return 'ayer'
  return fechaHora(fechaISO).split(' ')[0]
}

// ISO → "03/12/2026 18:12"
export const fechaHora = (fechaISO) => {
  const f = new Date(fechaISO)
  return `${pad(f.getDate())}/${pad(f.getMonth() + 1)}/${f.getFullYear()} ${pad(f.getHours())}:${pad(f.getMinutes())}`
}

// ---------- Reglas de alerta (condiciones que se mantienen mientras no se corrijan) ----------
// Cada alerta trae una "clave" única: mientras la condición siga, no se vuelve a notificar.

// Insumo activo: agotado / stock bajo, y por cada lote con existencias: vencido / por vencer.
// "Agotado" solo si ya se compró alguna vez (tiene lotes de compras no anuladas) y se acabó:
// un insumo que nunca se ha comprado no avisa (decidido el 2026-12-08).
export const alertasDeInsumo = (insumo, { unidad = '', hoy = new Date() } = {}) => {
  if (insumo.estado === false) return []
  const alertas = []
  const stock = `${insumo.stockActual} ${unidad}`.trim()

  const yaSeCompro = (insumo.lotes ?? []).some((l) => !l.anulado)

  if (insumo.stockActual <= 0) {
    if (yaSeCompro) alertas.push({ tipo: TIPO.AGOTADO, clave: `insumo-agotado-${insumo.id}`, idInsumo: insumo.id, descripcion: `${insumo.nombre} se agotó.` })
  } else if (insumo.stockActual <= insumo.stockMinimo) {
    alertas.push({
      tipo: TIPO.STOCK_BAJO,
      clave: `insumo-bajo-${insumo.id}`,
      idInsumo: insumo.id,
      descripcion: `${insumo.nombre} tiene ${stock}; el mínimo es ${`${insumo.stockMinimo} ${unidad}`.trim()}.`,
    })
  }

  for (const lote of insumo.lotes ?? []) {
    if (lote.anulado || !(lote.cantidadDisponible > 0)) continue
    const dias = diasHasta(lote.fechaVencimiento, hoy)
    if (dias === null) continue
    if (dias < 0) {
      alertas.push({
        tipo: TIPO.LOTE_VENCIDO,
        clave: `lote-vencido-${lote.id}`,
        idInsumo: insumo.id,
        descripcion: `El lote ${lote.codigoLote} de ${insumo.nombre} venció el ${fechaCorta(lote.fechaVencimiento)} y aún tiene ${lote.cantidadDisponible} ${unidad}.`,
      })
    } else if (dias < DIAS_AVISO_VENCIMIENTO) {
      alertas.push({
        tipo: TIPO.LOTE_POR_VENCER,
        clave: `lote-por-vencer-${lote.id}`,
        idInsumo: insumo.id,
        descripcion: `El lote ${lote.codigoLote} de ${insumo.nombre} vence ${dias === 0 ? 'hoy' : `en ${dias} ${dias === 1 ? 'día' : 'días'}`} (${fechaCorta(lote.fechaVencimiento)}).`,
      })
    }
  }
  return alertas
}

// Producto activo (o agotado): agotado / stock bajo. Los inactivos no avisan.
export const alertasDeProducto = (producto) => {
  if (producto.estado === 'Inactivo' || producto.activo === false) return []
  const stock = Number(producto.stock) || 0
  const minimo = Number(producto.stockMinimo) || 0
  const unidad = producto.unidadMedida ? ` ${producto.unidadMedida}` : ''
  if (stock <= 0) {
    return [{ tipo: TIPO.AGOTADO, clave: `producto-agotado-${producto.id}`, idProducto: producto.id, descripcion: `${producto.nombre} se agotó.` }]
  }
  if (minimo > 0 && stock <= minimo) {
    return [{
      tipo: TIPO.STOCK_BAJO,
      clave: `producto-bajo-${producto.id}`,
      idProducto: producto.id,
      descripcion: `${producto.nombre} tiene ${stock}${unidad}; el mínimo es ${minimo}${unidad}.`,
    }]
  }
  return []
}

// ---------- Listado ----------

export const infoTipo = (tipo) => TIPOS_INFO[tipo] ?? { titulo: 'Notificación', variant: 'accent' }

// Módulo de la notificación según el registro al que apunta: { nombre, ruta, campo }
export const moduloDe = (n) => MODULOS.find((m) => n[m.campo] != null) ?? { nombre: '', ruta: null, campo: null }

// Notificaciones que puede ver un rol, según sus privilegios ({ módulo: [acciones] }, como en Roles).
// Necesita "Ver notificaciones" y solo ve las de los módulos que tiene asignados:
// Gerente y Vendedor ven todas; el Panadero solo las de Producción; el Cliente ninguna.
export const notificacionesVisibles = (notificaciones, privilegios = {}) => {
  if (!privilegios.Notificaciones?.includes('ver_notificaciones')) return []
  return notificaciones.filter((n) => (privilegios[moduloDe(n).nombre]?.length ?? 0) > 0)
}

// Más recientes primero (dir 'desc') o más antiguas primero ('asc')
export const ordenarPorFecha = (notificaciones, dir = 'desc') =>
  [...notificaciones].sort((a, b) => (dir === 'asc' ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)))

export const filtrarNotificaciones = (notificaciones, { busqueda = '', lectura = '', modulo = '', tipo = '' }) => {
  const q = normalizarTexto(busqueda.trim())
  return notificaciones.filter((n) => {
    if (lectura === 'no-leidas' && n.leida) return false
    if (lectura === 'leidas' && !n.leida) return false
    if (tipo && n.tipo !== tipo) return false
    const nombreModulo = moduloDe(n).nombre
    if (modulo && nombreModulo !== modulo) return false
    if (q && !normalizarTexto(`${infoTipo(n.tipo).titulo} ${nombreModulo} ${n.descripcion}`).includes(q)) return false
    return true
  })
}

// A dónde lleva una notificación: el módulo y el registro que debe abrirse allí
// (navigate(ruta, { state: { abrirId } }) → el módulo abre su detalle)
export const destinoDe = (n) => {
  const modulo = moduloDe(n)
  return { ruta: modulo.ruta, abrirId: modulo.campo ? n[modulo.campo] : null }
}

export const contarFiltrosActivos = ({ lectura, modulo, tipo }) => [lectura, modulo, tipo].filter(Boolean).length
