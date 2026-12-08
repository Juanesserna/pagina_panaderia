import { useState } from 'react'
import { ventasPanelService } from '../services/ventasPanelService'
import { fechaHoyFormateada, horaActualFormateada } from '../utils/ventasHelpers'
import { useBuscadorCliente } from './useBuscadorCliente'
import { useCarritoProductos } from './useCarritoProductos'

// Modal "Nueva venta" (venta presencial). El id, la fecha y el precio los pone el backend;
// sin cliente se registra al cliente genérico (NN). No deja vender más de lo que hay en stock.
export function useNuevaVenta({ mostrarNotificacion }) {
  const [abierto, setAbierto] = useState(false)
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [metodo, setMetodo] = useState('efectivo')
  const [guardando, setGuardando] = useState(false)

  const buscador = useBuscadorCliente({ activo: abierto, mostrarNotificacion })
  const carrito = useCarritoProductos({ pedirCatalogo: ventasPanelService.catalogo, limitarAlStock: true, mostrarNotificacion })

  const puedeRegistrar = carrito.items.length > 0 && !guardando

  const abrir = () => {
    buscador.reiniciar()
    carrito.reiniciar()
    setMetodo('efectivo')
    setGuardando(false)
    setFecha(fechaHoyFormateada())
    setHora(horaActualFormateada())
    setAbierto(true)
  }

  const cerrar = () => setAbierto(false)

  const confirmar = async () => {
    if (!puedeRegistrar) return
    setGuardando(true)
    const res = await ventasPanelService.crear({ idCliente: buscador.cliente?.id, metodo, items: carrito.lineas() })
    setGuardando(false)
    if (!res.ok) {
      mostrarNotificacion('error', 'No se registró la venta', res.error)
      carrito.cargarCatalogo() // el stock pudo cambiar en otra caja
      return
    }
    setAbierto(false)
    mostrarNotificacion('exito', 'Venta registrada', `La venta ${res.venta.id} se creó correctamente`)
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
    puedeRegistrar,
    guardando,
    confirmar,
  }
}
