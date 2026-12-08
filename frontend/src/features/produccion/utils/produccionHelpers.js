import { getEmpleadoPorReferencia } from '../../empleados/services/empleadosService'
import { getCuentaEmpleado } from '../../usuarios/services/usuariosService'
import { origenOptions } from '@features/produccion/constants/produccion.constants'

export const PANADERO_ID = 2

export const cap = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

// "completado" y "cancelado" son estados finales: una vez que una orden llega a alguno de
// los dos, la orden completa (estado e ítems) queda bloqueada y ya no se puede modificar.
export const esEstadoFinal = (estado) => estado === 'completado' || estado === 'cancelado'

// Registro del historial de una orden: cada estado con la fecha y hora en que se asignó.
export const crearRegistroHistorial = (estado, fechaEstado) => ({ estado, fechaEstado })

// Producto nuevo dentro de una orden. La fecha del estado se asigna al guardar la orden.
export const crearItem = (nombre, unidadMedida) => ({
  nombre,
  unidadMedida,
  cantidadSolicitada: 1,
  cantidadProducida: null,
  estadoActual: 'pendiente',
  fechaEstado: '',
})

export const asignarFechaEstado = (items, fecha) => items.map((i) => (i.fechaEstado ? i : { ...i, fechaEstado: fecha }))

// Un producto completado es definitivo, y uno "en proceso" no puede volver a "pendiente".
export const esTransicionValida = (item, nuevoEstado) => {
  if (item.estadoActual === 'completado' || item.estadoActual === nuevoEstado) return false
  return nuevoEstado === 'completado' || nuevoEstado === 'en proceso'
}

// Estados que se ofrecen para un producto: el actual y los permitidos.
export const opcionesEstadoParaProducto = (item, opciones) =>
  opciones.filter((o) => o.value === item.estadoActual || esTransicionValida(item, o.value))

// Estado general según sus productos. Una orden que ya estuvo "en proceso" no vuelve a "pendiente"
// aunque al editarla se quite el único producto iniciado. "cancelado" no se calcula: es manual.
export const calcularEstadoOrden = (items, historial) => {
  if (items.length > 0 && items.every((i) => i.estadoActual === 'completado')) return 'completado'
  const iniciada = items.some((i) => i.estadoActual !== 'pendiente') || historial.some((h) => h.estado === 'en proceso')
  return iniciada ? 'en proceso' : 'pendiente'
}

// Cambia el estado de la orden y lo registra en el historial; si es el mismo, no registra nada.
export const aplicarEstadoOrden = (orden, estado, fecha) => {
  if (orden.estado === estado) return orden
  return {
    ...orden,
    estado,
    historial: [...orden.historial, crearRegistroHistorial(estado, fecha)],
    fechaFabricacion: estado === 'completado' && !orden.fechaFabricacion ? fecha : orden.fechaFabricacion,
  }
}

// Reemplaza los productos de la orden y recalcula su estado general.
export const aplicarItems = (orden, items, fecha) =>
  aplicarEstadoOrden(
    { ...orden, items: asignarFechaEstado(items, fecha) },
    calcularEstadoOrden(items, orden.historial),
    fecha
  )

export const aplicarEstadoProducto = (orden, nombre, estadoActual, cantidadProducida, fecha) =>
  aplicarItems(
    orden,
    orden.items.map((i) => (i.nombre === nombre ? { ...i, estadoActual, cantidadProducida, fechaEstado: fecha } : i)),
    fecha
  )

// Estado en el que quedaría la orden si se aplica el cambio a uno de sus productos.
export const estadoOrdenTrasCambio = (orden, nombre, estadoActual, cantidadProducida) =>
  aplicarEstadoProducto(orden, nombre, estadoActual, cantidadProducida, '').estado

export const contarCompletados = (items) => items.filter((i) => i.estadoActual === 'completado').length

export const esCantidadProducidaValida = (valor) => /^\d+$/.test(String(valor))

// Merma = producida - solicitada: negativa es faltante y positiva es excedente. Null si no se ha producido.
export const calcularMerma = (item) =>
  item.cantidadProducida === null ? null : item.cantidadProducida - item.cantidadSolicitada

export const textoMerma = (item) => {
  const merma = calcularMerma(item)
  if (merma === null) return 'Merma: por definir'
  if (merma === 0) return 'Merma: 0'
  return merma < 0 ? `Merma: ${merma} (faltante)` : `Merma: +${merma} (excedente)`
}

// Motivo por el que una orden no se puede eliminar, o null si la eliminación está permitida.
// Solo se eliminan órdenes manuales, sin venta o pedido asociado y que sigan en "pendiente".
// Las automáticas no: son una por producto y franja al día.
export const motivoNoEliminable = (orden) => {
  if (orden.ventaId) return `La orden está asociada al pedido ${orden.ventaId}`
  if (orden.producto === 'Automatica') return 'La orden fue generada automáticamente'
  if (orden.estado !== 'pendiente') return 'Solo se pueden eliminar órdenes en estado pendiente'
  return null
}

// Eliminar y cancelar órdenes son acciones exclusivas del administrador.
export const esAdministrador = (usuario) => usuario?.rol === 'admin'

// Validación de seguridad para eliminar o cancelar: devuelve el error, o null si es correcta.
// TEMPORAL: sin backend no hay contra qué comparar la contraseña; solo se exige que no esté vacía.
export const errorSeguridad = (usuario, password) => {
  if (!esAdministrador(usuario)) return 'Solo el administrador puede realizar esta acción'
  if (!password?.trim()) return 'Ingrese su contraseña de administrador'
  return null
}

// Convierte "DD/MM/YYYY HH:mm" a un Date real para poder comparar contra una franja de fechas.
export function parseFechaSolicitud(fecha) {
  const [datePart, timePart] = fecha.split(' ')
  const [d, m, y] = datePart.split('/').map(Number)
  const [hh, mm] = (timePart || '00:00').split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

// Minutos de producción de la orden: suma del tiempo por unidad de cada producto por lo solicitado.
// `tiempos` = { [producto]: minutos por unidad } (hoy viene del mock; será un campo de Productos).
export const calcularMinutosProduccion = (items, tiempos) =>
  items.reduce((suma, i) => suma + (tiempos[i.nombre] ?? 0) * i.cantidadSolicitada, 0)

// Planifica hacia atrás desde la entrega: inicia lo más tarde posible para terminar justo a tiempo,
// pero nunca antes de `desde`. minutosFaltantes > 0 significa que no alcanza el tiempo.
export const planificarEntrega = (items, tiempos, fechaEntrega, desde) => {
  const minutos = calcularMinutosProduccion(items, tiempos)
  const entrega = parseFechaSolicitud(fechaEntrega).getTime()
  const inicio = Math.max(desde, entrega - minutos * 60000)
  const fin = inicio + minutos * 60000
  return {
    minutos,
    inicio: new Date(inicio),
    fin: new Date(fin),
    minutosFaltantes: Math.max(0, Math.ceil((fin - entrega) / 60000)),
  }
}

// Inicio planificado: al solicitarla o, si la orden tiene entrega, según esa fecha.
export const calcularInicioPlanificado = (fechaSolicitud, items, tiempos, fechaEntrega) =>
  fechaEntrega
    ? formatFecha(planificarEntrega(items, tiempos, fechaEntrega, parseFechaSolicitud(fechaSolicitud).getTime()).inicio)
    : fechaSolicitud

// Fecha prevista = inicio planificado + minutos de producción.
export const calcularFechaPrevista = (fechaSolicitud, items, tiempos, fechaEntrega) => {
  const fecha = parseFechaSolicitud(calcularInicioPlanificado(fechaSolicitud, items, tiempos, fechaEntrega))
  fecha.setMinutes(fecha.getMinutes() + calcularMinutosProduccion(items, tiempos))
  return formatFecha(fecha)
}

export const conFechaPrevista = (orden, tiempos) => ({
  ...orden,
  fechaInicio: calcularInicioPlanificado(orden.fechaSolicitud, orden.items, tiempos, orden.fechaEntrega),
  fechaPrevista: calcularFechaPrevista(orden.fechaSolicitud, orden.items, tiempos, orden.fechaEntrega),
})

// Minutos transcurridos desde la fecha prevista (negativo si todavía no llega).
export const minutosRetraso = (orden, ahora) =>
  Math.floor((ahora - parseFechaSolicitud(orden.fechaPrevista).getTime()) / 60000)

// Una orden abierta está retrasada cuando supera su fecha prevista, sea cual sea su estado. Las fechas no
// guardan segundos, así que cuenta desde el primer minuto completo.
export const estaRetrasada = (orden, ahora) =>
  !esEstadoFinal(orden.estado) && minutosRetraso(orden, ahora) >= 1

// "A tiempo": abierta y sin retraso, o completada a más tardar en su fecha prevista.
export const estaATiempo = (orden, ahora) => {
  if (orden.estado === 'cancelado') return false
  if (orden.estado === 'completado') {
    return parseFechaSolicitud(orden.fechaFabricacion) <= parseFechaSolicitud(orden.fechaPrevista)
  }
  return !estaRetrasada(orden, ahora)
}

// Promedio en minutos de las órdenes retrasadas, o null si no hay ninguna.
export const promedioRetraso = (ordenes, ahora) => {
  const retrasos = ordenes.filter((o) => estaRetrasada(o, ahora)).map((o) => minutosRetraso(o, ahora))
  if (retrasos.length === 0) return null
  return Math.round(retrasos.reduce((suma, m) => suma + m, 0) / retrasos.length)
}

// 45 -> "45 min", 130 -> "2 h 10 min", 1500 -> "1 d 1 h"
export const formatDuracion = (minutos) => {
  const dias = Math.floor(minutos / 1440)
  const horas = Math.floor((minutos % 1440) / 60)
  const min = minutos % 60
  if (dias > 0) return horas > 0 ? `${dias} d ${horas} h` : `${dias} d`
  if (horas > 0) return min > 0 ? `${horas} h ${min} min` : `${horas} h`
  return `${min} min`
}

export const nombreOrigen = (orden) => origenOptions.find((o) => o.value === orden.producto)?.label ?? orden.producto

// Las órdenes automáticas no tienen empleado asociado.
export const nombreGenerador = (orden) => orden.generadoPor?.nombre ?? 'Sin empleado'
export const documentoGenerador = (orden) => orden.generadoPor?.documento ?? 'No aplica'

// Las órdenes nuevas usan un ID estable. Las antiguas pueden guardar un documento.
export const SIN_ENCARGADO = 'sin-asignar'
const referenciaEmpleado = empleado => 'empleado:' + empleado.id

export const nombreEncargado = (orden, empleados) =>
  getEmpleadoPorReferencia(orden.encargado)?.nombre ??
  empleados.find(e => e.documento === orden.encargado)?.nombre ??
  (orden.encargado ? String(orden.encargado) : 'Sin asignar')

export function esEncargadoDisponible(referencia) {
  if (typeof referencia !== 'string' || !referencia.startsWith('empleado:')) return false
  const empleado = getEmpleadoPorReferencia(referencia)
  const cuenta = getCuentaEmpleado(empleado)
  return empleado?.estado === 'Activo' && cuenta?.estado === 'Activo' &&
    cuenta.estadoRol === 'Activo' && cuenta.id_rol === PANADERO_ID
}

export const opcionesEncargado = (panaderos, empleados, encargadoActual) => {
  const actual = getEmpleadoPorReferencia(encargadoActual) ?? empleados.find(e => e.documento === encargadoActual)
  const opciones = panaderos.filter(e => e.id !== actual?.id && esEncargadoDisponible(referenciaEmpleado(e)))
  return [
    { value: SIN_ENCARGADO, label: 'Sin asignar' },
    ...opciones.map(e => ({ value: referenciaEmpleado(e), label: e.nombre })),
    ...(encargadoActual && encargadoActual !== SIN_ENCARGADO
      ? [{ value: encargadoActual, label: actual?.nombre ?? String(encargadoActual) }]
      : []),
  ]
}

export const textoFechaFabricacion = (orden) => orden.fechaFabricacion || 'Por definir'

// Búsqueda libre sobre las columnas visibles del listado, más el origen y los productos de la orden.
export const coincideBusqueda = (orden, texto, ahora) => {
  const q = texto.toLowerCase()
  const campos = [
    String(orden.id),
    documentoGenerador(orden),
    orden.fechaSolicitud,
    orden.fechaPrevista,
    textoFechaFabricacion(orden),
    orden.estado,
    estaRetrasada(orden, ahora) ? 'retrasada' : '',
    estaATiempo(orden, ahora) ? 'a tiempo' : '',
    orden.producto,
    nombreOrigen(orden),
    ...orden.items.map((i) => i.nombre),
  ]
  return campos.some((campo) => campo.toLowerCase().includes(q))
}

export const totalCantidad = (orden) => orden.items.reduce((s, i) => s + i.cantidadSolicitada, 0)

// Total solicitado por unidad de medida: no se suman cantidades de unidades distintas.
export const textoCantidadTotal = (orden) => {
  const porUnidad = {}
  for (const i of orden.items) porUnidad[i.unidadMedida] = (porUnidad[i.unidadMedida] ?? 0) + i.cantidadSolicitada
  return Object.entries(porUnidad)
    .map(([unidad, total]) => `${total} ${unidad}`)
    .join(' · ')
}

export const formatFecha = (d) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// El id es consecutivo: ordenar por él (desc) muestra primero la orden más nueva.
export const ordenarOrdenes = (ordenes, sortDir) =>
  [...ordenes].sort((a, b) => (sortDir === 'asc' ? a.id - b.id : b.id - a.id))

// Siguiente id disponible: 1, 2, 3...
export const siguienteIdOrden = (ordenes) => {
  return ordenes.reduce((max, o) => Math.max(max, o.id), 0) + 1
}

// Total consolidado de insumos de una orden, sumando insumos iguales entre productos distintos.
// `recetas` = { [producto]: [{ nombre, cantidad, unidad }] } (hoy viene del mock).
export const calcularInsumos = (items, recetas) => {
  const acumulado = {}
  for (const item of items) {
    const receta = recetas[item.nombre]
    if (!receta) continue
    for (const insumo of receta) {
      const total = insumo.cantidad * item.cantidadSolicitada
      if (acumulado[insumo.nombre]) {
        acumulado[insumo.nombre].cantidad += total
      } else {
        acumulado[insumo.nombre] = { cantidad: total, unidad: insumo.unidad }
      }
    }
  }
  return Object.entries(acumulado).map(([nombre, { cantidad, unidad }]) => ({ nombre, cantidad, unidad }))
}

// Ficha técnica de un producto de la orden: insumos por unidad y para la cantidad solicitada.
export const calcularFichaProducto = (item, recetas) =>
  (recetas[item.nombre] ?? []).map(({ nombre, cantidad, unidad }) => ({
    nombre,
    unidad,
    porUnidad: cantidad,
    total: cantidad * item.cantidadSolicitada,
  }))

export const formatCantidadInsumo = (cantidad) =>
  cantidad % 1 === 0 ? cantidad : cantidad.toFixed(3).replace(/\.?0+$/, '')

// Cantidad de la ficha con su unidad, legible: 2500 g → "2.5 kg", 300 ml → "300 ml"
export { textoCantidad as cantidadConUnidad } from '@shared/utils/unidades'
