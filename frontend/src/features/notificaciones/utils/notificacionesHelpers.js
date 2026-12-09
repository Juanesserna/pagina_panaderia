// Funciones puras del dominio "notificaciones": no usan React ni acceden a datos.
import { MODULOS, TIPOS_INFO } from '../constants/notificaciones.constants'

const pad = (n) => String(n).padStart(2, '0')

// Minúsculas y sin tildes, para buscar texto
export const normalizarTexto = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

// ---------- Fechas ----------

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

// ---------- Listado ----------

export const infoTipo = (tipo) => TIPOS_INFO[tipo] ?? { titulo: 'Notificación', variant: 'accent' }

// Módulo de la notificación según el registro al que apunta: { nombre, ruta, campo }
export const moduloDe = (n) => MODULOS.find((m) => n[m.campo] != null) ?? { nombre: '', ruta: null, campo: null }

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
