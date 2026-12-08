import { useRef, useState } from 'react'
import { pedidosService } from '../services/pedidosService'
import { calcularResumenFinanciero, pagosPermitidos } from '../utils/pedidosHelpers'

const MAX_BYTES = 2 * 1024 * 1024
const TIPOS = ['image/png', 'image/jpeg', 'image/webp']

const leerComoDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
    reader.readAsDataURL(file)
  })

// Comprobantes de un pedido: 1 (100 %) o 2 (50 % c/u). Al abrir se pide el detalle, que trae los enlaces
// de las imágenes (vencen a los pocos minutos). El backend pasa el pedido a "pago parcial" si aún falta saldo.
export function useAbonosPedido({ mostrarNotificacion }) {
  const [pedido, setPedido] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  const inputRef = useRef(null)
  const slotRef = useRef(null)

  const abrir = async (item) => {
    setPedido(item)
    const detalle = await pedidosService.detalle(item.id)
    if (detalle) setPedido((actual) => (actual?.id === detalle.id ? detalle : actual))
  }

  const cerrar = () => {
    setPedido(null)
    slotRef.current = null
  }

  const solicitarComprobante = (slot) => {
    slotRef.current = slot
    inputRef.current?.click()
  }

  const handleImagenSeleccionada = async (e) => {
    const file = e.target.files?.[0]
    const slot = slotRef.current
    e.target.value = ''
    slotRef.current = null
    if (!file || !slot || !pedido) return
    if (!TIPOS.includes(file.type)) {
      mostrarNotificacion('error', 'Formato no permitido', 'El comprobante debe ser una imagen PNG, JPG o WEBP')
      return
    }
    if (file.size > MAX_BYTES) {
      mostrarNotificacion('error', 'Imagen muy pesada', 'El comprobante no puede pasar de 2 MB')
      return
    }

    setSubiendo(true)
    try {
      const res = await pedidosService.subirComprobante(pedido.id, slot, await leerComoDataUrl(file))
      if (!res.ok) {
        mostrarNotificacion('error', 'No se guardó el comprobante', res.error)
        return
      }
      setPedido(res.pedido)
      mostrarNotificacion('exito', 'Comprobante guardado', `Se guardó el comprobante del pedido ${pedido.id}`)
    } catch (error) {
      mostrarNotificacion('error', 'No se guardó el comprobante', error.message)
    } finally {
      setSubiendo(false)
    }
  }

  const comprobanteDeSlot = (slot) => pedido?.abonos?.find((a) => a.slot === slot) ?? null

  const resumen = calcularResumenFinanciero(pedido)
  const cantidadPagos = pagosPermitidos(pedido)
  const slots = Array.from({ length: cantidadPagos }, (_, i) => i + 1)
  const montoPorPago = (pedido?.total || 0) / cantidadPagos

  return {
    abierto: Boolean(pedido),
    pedido,
    abrir,
    cerrar,
    subiendo,
    inputRef,
    solicitarComprobante,
    handleImagenSeleccionada,
    comprobanteDeSlot,
    cantidadPagos,
    slots,
    montoPorPago,
    totalPedido: resumen.totalPedido,
    totalPagado: resumen.totalPagado,
    diferenciaPorPagar: resumen.diferenciaPorPagar,
    porcentajePagado: resumen.porcentajePagado,
  }
}
