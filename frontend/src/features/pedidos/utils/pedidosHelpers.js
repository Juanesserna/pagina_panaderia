import { estadoOptions } from '../constants/pedidos.constants'

const pad = (n) => String(n).padStart(2, '0')

export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')

export const normalizarTexto = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const contieneCaracterEspecial = (texto) => /[^a-zA-Z0-9À-ÿ\s]/.test(texto || '')

// Comprobantes / pagos permitidos (pagoUnico = true -> 1 pago 100%, false -> 2 abonos 50%)
export const pagosPermitidos = (pedido) => (pedido?.pagoUnico === false ? 2 : 1)

// ---------- Entrega ----------

// "DD/MM/YYYY HH:mm", o null si el pedido no tiene fecha de entrega.
export const textoEntrega = (pedido) =>
  pedido?.fechaEntrega ? `${pedido.fechaEntrega} ${pedido.horaEntrega || '00:00'}` : null

// De los campos del formulario ("YYYY-MM-DD", "HH:mm") a Date, o null si faltan.
export const entregaDesdeCampos = (fecha, hora) => (fecha && hora ? new Date(`${fecha}T${hora}:00`) : null)

// "YYYY-MM-DD" -> "DD/MM/YYYY"
export const fechaDesdeCampo = (fecha) => fecha.split('-').reverse().join('/')

// Error de la fecha de entrega del formulario, o null si es válida.
export const errorEntrega = (fecha, hora, ahora = Date.now()) => {
  const entrega = entregaDesdeCampos(fecha, hora)
  if (!entrega) return 'Indica la fecha y la hora de entrega'
  return entrega.getTime() <= ahora ? 'La entrega debe ser posterior a este momento' : null
}

// ---------- Seguridad ----------

export const esAdministrador = (usuario) => ['admin', 'gerente'].includes((usuario?.rol || '').toLowerCase())

// Validación para anular: devuelve el error, o null si es correcta.
// TEMPORAL: sin backend no hay contra qué comparar la contraseña; solo se exige que no esté vacía.
export const errorSeguridadAnulacion = (usuario, password) => {
  if (!esAdministrador(usuario)) return 'Solo el Administrador o Gerente puede anular pedidos'
  if (!password?.trim()) return 'Debe ingresar la contraseña de administrador'
  return null
}

// Tarea 4: Bloqueo estricto si está Anulado
export const esTransicionValida = (estadoActual, nuevoEstado) => {
  if (estadoActual === nuevoEstado) return true
  if (estadoActual === 'anulado') return false // No permite cambios una vez anulado
  if (estadoActual === 'completado') return nuevoEstado === 'anulado'
  return true
}

export const opcionesEstadoParaFila = (estadoActual) =>
  estadoOptions.filter((o) => esTransicionValida(estadoActual, o.value))

export const obtenerNombreCliente = (pedido) => {
  if (pedido.origen === 'manual') {
    return pedido.cliente?.trim() || 'Cliente general'
  }
  return pedido.usuario || 'Cliente general'
}

export const siguienteIdPedido = (pedidos = []) => {
  const maxNum = pedidos.reduce((max, p) => {
    const n = parseInt(String(p.id || '').replace(/\D/g, ''), 10) || 0
    return Math.max(max, n)
  }, 100)
  return String(maxNum + 1)
}

export const fechaHoyFormateada = () => {
  const ahora = new Date()
  return `${pad(ahora.getDate())}/${pad(ahora.getMonth() + 1)}/${ahora.getFullYear()}`
}

export const horaActualFormateada = () => {
  const ahora = new Date()
  return `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`
}

export const productoSinStock = (producto) => {
  if (!producto) return false
  if (typeof producto.stock === 'number') return producto.stock <= 0
  return normalizarTexto(producto.nombre) === 'pan frances'
}

// Tarea 5: Visualizar resumen financiero del pedido
export function calcularResumenFinanciero(pedido, abonosLista = null) {
  const totalPedido = Number(pedido?.total) || 0
  const abonos = abonosLista ?? pedido?.abonos ?? []

  if (!abonos || abonos.length === 0) {
    return {
      totalPedido,
      totalPagado: 0,
      diferenciaPorPagar: totalPedido,
      cantidadAbonos: 0,
      porcentajePagado: 0,
      estaPagadoTotalmente: false,
    }
  }

  const cantidadPagos = pagosPermitidos(pedido)
  const montoPorPago = cantidadPagos > 0 ? totalPedido / cantidadPagos : totalPedido

  const totalPagado = abonos.reduce((sum, a) => {
    const val = typeof a.monto === 'number' && a.monto > 0 ? a.monto : montoPorPago
    return sum + val
  }, 0)

  const diferenciaPorPagar = Math.max(totalPedido - totalPagado, 0)
  const porcentajePagado = totalPedido > 0 ? Math.min(Math.round((totalPagado / totalPedido) * 100), 100) : 0

  return {
    totalPedido,
    totalPagado,
    diferenciaPorPagar,
    cantidadAbonos: abonos.length,
    cantidadPagos,
    montoPorPago,
    porcentajePagado,
    estaPagadoTotalmente: diferenciaPorPagar <= 0,
  }
}

// ---------- Pago mínimo para producir ----------

const PAGO_MINIMO = 0.5

// Estados que implican que la producción ya empezó.
export const requierePagoMinimo = (estado) => estado === 'en proceso' || estado === 'completado'

// Motivo por el que aún no se puede producir, o null si el pago mínimo está cubierto.
export const motivoBloqueoPago = (pedido) => {
  const { totalPedido, totalPagado, diferenciaPorPagar } = calcularResumenFinanciero(pedido)
  if (totalPagado > 0 && totalPagado >= totalPedido * PAGO_MINIMO) return null
  const requisito =
    pagosPermitidos(pedido) === 1 ? 'la captura del pago único (100%)' : 'al menos la primera captura (50%)'
  return `Para iniciar la producción se requiere ${requisito}. Saldo pendiente: $${diferenciaPorPagar.toFixed(2)}`
}

export const estaCerrado = (pedido) => pedido.estado === 'anulado' || pedido.estado === 'completado'

// Todos los motivos por los que no se puede generar la orden de producción de un pedido.
export const motivosBloqueoOrden = (pedido, usuario) => {
  if (estaCerrado(pedido)) return [`El pedido está ${pedido.estado}.`]
  const motivos = []
  if (!esAdministrador(usuario)) motivos.push('Solo el administrador puede generar órdenes de producción.')
  if (!pedido.items?.length) motivos.push('El pedido no tiene productos detallados.')
  if (!textoEntrega(pedido)) motivos.push('El pedido no tiene fecha de entrega.')
  const pago = motivoBloqueoPago(pedido)
  if (pago) motivos.push(`${pago}.`)
  return motivos
}

// Motivo por el que un estado no se puede elegir en el modal, o null.
export const motivoBloqueoEstado = (pedido, estado, usuario) => {
  if (estado === pedido.estado) return null
  if (estado === 'anulado' && !esAdministrador(usuario)) return 'Solo el Administrador o Gerente puede anular pedidos'
  return requierePagoMinimo(estado) ? motivoBloqueoPago(pedido) : null
}
