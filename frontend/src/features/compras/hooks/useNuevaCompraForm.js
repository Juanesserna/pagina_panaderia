import { useState } from 'react'
import { ESTADO } from '../constants/compras.constants'
import {
  calcularSubtotal,
  calcularTotal,
  construirCompra,
  crearItemVacio,
  esValida,
  fechaHoyFormateada,
  siguienteIdCompra,
  sumarIva,
  validarCompra,
} from '../utils/comprasHelpers'

// Estado del formulario "Nueva orden de compra".
// Se usa dentro de un componente que se monta cada vez que el modal se abre,
// así el formulario siempre arranca limpio (sin efectos de "reset").
export function useNuevaCompraForm({ compras, proveedores, insumos }) {
  // id y fecha los pone el sistema (el usuario no los edita)
  const [meta] = useState(() => ({ id: siguienteIdCompra(compras), fecha: fechaHoyFormateada() }))

  const [form, setForm] = useState(() => ({
    estado: ESTADO.REGISTRADA,
    proveedorId: proveedores.find((p) => p.activo)?.id ?? '',
    numeroFactura: '',
    fechaFactura: '',
    horaFacturacion: '',
    descuento: 0,
    // IVA total: se calcula sumando el IVA de cada insumo, pero se puede ajustar a mano
    // (transporte, facturas con el IVA sobre el total...). ivaManual = true cuando se ajustó.
    ivaTotal: 0,
    ivaManual: false,
    notas: '',
    items: [crearItemVacio()],
  }))

  // Los errores se muestran después del primer intento de guardar
  const [intentado, setIntentado] = useState(false)

  // Bloque "Lote" abierto por línea (clave interna). La primera línea arranca abierta.
  const [lotesAbiertos, setLotesAbiertos] = useState(() => ({ [form.items[0].clave]: true }))

  const cambiarCampo = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }))

  const cambiarItem = (idx, campo, valor) =>
    setForm((prev) => {
      const items = [...prev.items]
      items[idx] = { ...items[idx], [campo]: valor }
      return { ...prev, items }
    })

  const agregarItem = () => {
    const nuevo = crearItemVacio()
    setForm((prev) => ({ ...prev, items: [...prev.items, nuevo] }))
    setLotesAbiertos((prev) => ({ ...prev, [nuevo.clave]: true }))
  }

  const quitarItem = (idx) => {
    if (form.items.length <= 1) return
    const clave = form.items[idx].clave
    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))
    setLotesAbiertos((prev) => {
      const siguiente = { ...prev }
      delete siguiente[clave]
      return siguiente
    })
  }

  const alternarLote = (clave) => setLotesAbiertos((prev) => ({ ...prev, [clave]: !prev[clave] }))

  // IVA
  const ivaCalculado = sumarIva(form.items)
  const ivaTotal = form.ivaManual ? form.ivaTotal : ivaCalculado
  const cambiarIvaTotal = (valor) => setForm((prev) => ({ ...prev, ivaTotal: valor, ivaManual: true }))
  const usarIvaCalculado = () => setForm((prev) => ({ ...prev, ivaManual: false }))

  // Totales
  const subtotalBruto = form.items.reduce((suma, i) => suma + (Number(i.cantidad) || 0) * (Number(i.valorUnitario) || 0), 0)
  const subtotal = calcularSubtotal(form.items)
  const descuento = form.descuento || 0
  const total = calcularTotal({ subtotal, descuento, ivaTotal })
  // Monto total descontado: descuentos por línea + descuento general
  const totalDescontado = subtotalBruto - Math.round(subtotal * (1 - descuento / 100))

  const errores = validarCompra(form, { compras })
  const valido = esValida(errores)

  // Devuelve la compra lista para guardar, o null (y muestra los errores) si falta algo
  const construir = () => {
    setIntentado(true)
    if (!valido) {
      // Abre el bloque de lote de las líneas a las que les falta el vencimiento
      const conError = Object.entries(errores.items).filter(([, e]) => e.fechaVencimiento).map(([clave]) => clave)
      setLotesAbiertos((prev) => ({ ...prev, ...Object.fromEntries(conError.map((c) => [c, true])) }))
      return null
    }
    return construirCompra({ ...meta, ...form, ivaTotal, insumos })
  }

  return {
    meta,
    form,
    lotesAbiertos,
    subtotal,
    ivaTotal,
    ivaCalculado,
    total,
    totalDescontado,
    errores: intentado ? errores : { general: {}, items: {} },
    cambiarCampo,
    cambiarItem,
    agregarItem,
    quitarItem,
    alternarLote,
    cambiarIvaTotal,
    usarIvaCalculado,
    construir,
  }
}
