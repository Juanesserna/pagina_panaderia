import { useState, useMemo } from 'react'
import { SIN_ENCARGADO, calcularFechaPrevista, crearItem, esEstadoFinal, formatFecha } from '@features/produccion/utils/produccionHelpers'

// Estado del formulario "Nueva orden" / "Editar orden" (modal master-detail).
export function useOrdenForm(catalogo, tiempos, unidades) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('nueva')
  const [editingId, setEditingId] = useState(null)
  const [editingOrden, setEditingOrden] = useState(null)
  const [items, setItems] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [formId, setFormId] = useState('')
  const [fechaSolicitud, setFechaSolicitud] = useState('')
  const [encargado, setEncargado] = useState(SIN_ENCARGADO)

  // Catálogo filtrado por el buscador
  const productosFiltrados = useMemo(
    () => catalogo.filter((p) => p.toLowerCase().includes(busqueda.toLowerCase())),
    [catalogo, busqueda]
  )

  const abrirNueva = (idSiguiente) => {
    setMode('nueva')
    setEditingId(null)
    setEditingOrden(null)
    setBusqueda('')
    setItems([])
    setFormId(idSiguiente)
    setFechaSolicitud(formatFecha(new Date()))
    setEncargado(SIN_ENCARGADO)
    setOpen(true)
  }

  const abrirEditar = (orden) => {
    if (esEstadoFinal(orden.estado)) return
    setMode('editar')
    setEditingId(orden.id)
    setEditingOrden(orden)
    setBusqueda('')
    setItems(orden.items.map((i) => ({ ...i })))
    setFechaSolicitud(orden.fechaSolicitud)
    setEncargado(orden.encargado ?? SIN_ENCARGADO)
    setOpen(true)
  }

  const cerrar = () => setOpen(false)

  // Un producto completado ya no admite cambios en lo solicitado.
  const estaCompletado = (nombre) => items.some((i) => i.nombre === nombre && i.estadoActual === 'completado')

  // Agrega 1 unidad (la cantidad se modifica solo en el resumen). Devuelve true si se agregó.
  const agregarProducto = (nombre) => {
    if (!nombre || estaCompletado(nombre)) return false
    setItems((prev) => {
      const existente = prev.find((i) => i.nombre === nombre)
      if (existente) {
        return prev.map((i) => (i.nombre === nombre ? { ...i, cantidadSolicitada: i.cantidadSolicitada + 1 } : i))
      }
      return [...prev, crearItem(nombre, unidades[nombre])]
    })
    return true
  }

  // Agrega el primer producto que coincide con la búsqueda
  const agregarPrimerCoincidente = () => {
    if (agregarProducto(productosFiltrados[0])) setBusqueda('')
  }

  const quitarProducto = (nombre) => {
    if (estaCompletado(nombre)) return
    setItems((prev) => prev.filter((i) => i.nombre !== nombre))
  }

  const actualizarCantidad = (nombre, nuevaCantidad) => {
    if (estaCompletado(nombre)) return
    if (nuevaCantidad <= 0) {
      quitarProducto(nombre)
      return
    }
    setItems((prev) => prev.map((i) => (i.nombre === nombre ? { ...i, cantidadSolicitada: nuevaCantidad } : i)))
  }

  const fechaPrevista = items.length > 0 ? calcularFechaPrevista(fechaSolicitud, items, tiempos, editingOrden?.fechaEntrega) : 'Por definir'

  return {
    open,
    mode,
    editingId,
    editingOrden,
    items,
    busqueda,
    setBusqueda,
    formId,
    fechaSolicitud,
    fechaPrevista,
    encargado,
    setEncargado,
    productosFiltrados,
    unidades,
    abrirNueva,
    abrirEditar,
    cerrar,
    agregarProducto,
    agregarPrimerCoincidente,
    quitarProducto,
    actualizarCantidad,
  }
}
