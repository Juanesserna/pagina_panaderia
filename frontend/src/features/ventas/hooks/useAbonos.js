import { useMemo, useRef, useState } from 'react'
import { ventasPanelService } from '../services/ventasPanelService'
import { calcularResumenPagos } from '../utils/ventasPagos'

const MAX_BYTES = 2 * 1024 * 1024
const TIPOS = ['image/png', 'image/jpeg', 'image/webp']

const leerComoDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
    reader.readAsDataURL(file)
  })

// Pagos de una venta: 1 comprobante (100%) o 2 (50% c/u) si es encargo.
// Al abrir se pide el detalle: trae los enlaces de las imágenes, que vencen a los pocos minutos.
// El backend pasa la venta a "pago parcial" si con el comprobante aún falta saldo.
export function useAbonos({ mostrarNotificacion }) {
  const [abierto, setAbierto] = useState(false)
  const [venta, setVenta] = useState(null)
  const [subiendo, setSubiendo] = useState(false)
  const inputRef = useRef(null)
  const slotRef = useRef(null)

  const abrir = async (v) => {
    setVenta(v)
    setAbierto(true)
    const detalle = await ventasPanelService.obtener(v.id)
    // Solo si el modal sigue mostrando esa venta
    if (detalle) setVenta((actual) => (actual?.id === detalle.id ? detalle : actual))
  }

  const cerrar = () => {
    setAbierto(false)
    setVenta(null)
    slotRef.current = null
  }

  // slot: 1 o 2. Sirve tanto para subir como para reemplazar el comprobante.
  const solicitarComprobante = (slot) => {
    slotRef.current = slot
    inputRef.current?.click()
  }

  const handleImagenSeleccionada = async (e) => {
    const file = e.target.files?.[0]
    const slot = slotRef.current
    e.target.value = ''
    slotRef.current = null
    if (!file || !slot || !venta) return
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
      const res = await ventasPanelService.subirComprobante(venta.id, slot, await leerComoDataUrl(file))
      if (!res.ok) {
        mostrarNotificacion('error', 'No se guardó el comprobante', res.error)
        return
      }
      setVenta(res.venta)
      mostrarNotificacion('exito', 'Comprobante guardado', `Se guardó el comprobante de la venta ${venta.id}`)
    } catch (error) {
      mostrarNotificacion('error', 'No se guardó el comprobante', error.message)
    } finally {
      setSubiendo(false)
    }
  }

  const comprobantes = useMemo(() => venta?.comprobantes ?? [], [venta])
  const resumen = useMemo(() => calcularResumenPagos(venta, comprobantes), [venta, comprobantes])
  const comprobanteDeSlot = (slot) => comprobantes.find((c) => c.slot === slot)

  return {
    abierto,
    venta,
    abrir,
    cerrar,
    subiendo,
    inputRef,
    solicitarComprobante,
    handleImagenSeleccionada,
    comprobanteDeSlot,
    ...resumen,
  }
}
