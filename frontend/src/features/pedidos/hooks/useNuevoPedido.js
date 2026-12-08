import { useState } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { useBuscadorCliente } from '@features/ventas/hooks/useBuscadorCliente'
import { useCarritoProductos } from '@features/ventas/hooks/useCarritoProductos'
import { pedidosService } from '../services/pedidosService'
import {
  entregaDesdeCampos,
  errorEntrega,
  fechaDesdeCampo,
  fechaHoyFormateada,
  horaActualFormateada,
} from '../utils/pedidosHelpers'

// Modal "Nuevo pedido": igual a Nueva venta, más la entrega y el pago dividido. El id, la fecha y el precio
// los pone el backend. Exige un cliente identificado; el stock no limita (se fabrica por encargo).
export function useNuevoPedido({ mostrarNotificacion }) {
  const [abierto, setAbierto] = useState(false)
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [metodo, setMetodo] = useState('transferencia')
  const [pagoDividido, setPagoDividido] = useState(false) // false = pago único (100 %) · true = 2 pagos del 50 %
  const [fechaEntrega, setFechaEntrega] = useState('') // "YYYY-MM-DD"
  const [horaEntrega, setHoraEntrega] = useState('') // "HH:mm"
  const [aperturaMs, setAperturaMs] = useState(0)
  const [guardando, setGuardando] = useState(false)

  const buscador = useBuscadorCliente({ activo: abierto, mostrarNotificacion, conGenerico: false })
  const carrito = useCarritoProductos({ pedirCatalogo: pedidosService.catalogo, limitarAlStock: false, mostrarNotificacion })

  const errorFechaEntrega = errorEntrega(fechaEntrega, horaEntrega, aperturaMs)
  const puedeRegistrar = carrito.items.length > 0 && Boolean(buscador.cliente) && !errorFechaEntrega && !guardando

  // Minutos que faltarían para cumplir con la entrega si se produjera desde ya (0 = alcanza)
  const minutosFaltantes =
    errorFechaEntrega || carrito.items.length === 0
      ? 0
      : ordenesService.planificar(carrito.items, `${fechaDesdeCampo(fechaEntrega)} ${horaEntrega}`, aperturaMs).minutosFaltantes

  const abrir = () => {
    buscador.reiniciar()
    carrito.reiniciar()
    setMetodo('transferencia')
    setPagoDividido(false)
    setFechaEntrega('')
    setHoraEntrega('')
    setGuardando(false)
    setFecha(fechaHoyFormateada())
    setHora(horaActualFormateada())
    setAperturaMs(Date.now())
    setAbierto(true)
  }

  const cerrar = () => setAbierto(false)

  const confirmar = async () => {
    if (!puedeRegistrar) return
    const errorActual = errorEntrega(fechaEntrega, horaEntrega)
    if (errorActual) {
      mostrarNotificacion('error', 'Fecha de entrega no válida', errorActual)
      return
    }
    setGuardando(true)
    const res = await pedidosService.crear({
      idCliente: buscador.cliente.id,
      metodo,
      pagoUnico: !pagoDividido,
      fechaEntrega: entregaDesdeCampos(fechaEntrega, horaEntrega).toISOString(),
      items: carrito.lineas(),
    })
    setGuardando(false)
    if (!res.ok) {
      mostrarNotificacion('error', 'No se registró el pedido', res.error)
      return
    }
    setAbierto(false)
    mostrarNotificacion('exito', 'Pedido registrado', `El pedido ${res.pedido.id} se creó con estado Pendiente`)
  }

  return {
    ...carrito,
    abierto,
    abrir,
    cerrar,
    fecha,
    hora,
    buscador,
    metodo,
    setMetodo,
    pagoDividido,
    setPagoDividido,
    fechaEntrega,
    setFechaEntrega,
    horaEntrega,
    setHoraEntrega,
    errorFechaEntrega,
    minutosFaltantes,
    puedeRegistrar,
    guardando,
    confirmar,
  }
}
