import { useState, useMemo } from 'react'
import { calcularFechaPrevista, crearItem, esEstadoFinal, formatFecha } from '@features/produccion/utils/produccionHelpers'

// Estado del formulario "Nueva orden" / "Editar orden" (modal master-detail).
// `idsProductos` = { [nombre]: id } del catálogo (el nombre del producto es único).
export function useOrdenForm(catalogo, tiempos, unidades, idsProductos) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('nueva')
  const [editingId, setEditingId] = useState(null)
  const [editingOrden, setEditingOrden] = useState(null)
  const [items, setItems] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [fechaSolicitud, setFechaSolicitud] = useState('')
  // Panadero a cargo: id como texto ('' = sin asignar), para el selector
  const [encargado, setEncargado] = useState('')

  // Catálogo filtrado por el buscador
  const productosFiltrados = useMemo(
    () => catalogo.filter((p) => p.toLowerCase().includes(busqueda.toLowerCase())),
    [catalogo, busqueda]
  )

  const abrirNueva = () => {
    setMode('nueva')
    setEditingId(null)
    setEditingOrden(null)
    setBusqueda('')
    setItems([])
    setFechaSolicitud(formatFecha(new Date()))
    setEncargado('')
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
    setEncargado(orden.encargado ? String(orden.encargado.id) : '')
    setOpen(true)
  }

  const cerrar = () => {
    if (!guardando) setOpen(false)
  }

  // Id del encargado a enviar: null = sin asignar; undefined = al editar, no cambió (se deja como está)
  const idEncargado = () => {
    const original = editingOrden?.encargado ? String(editingOrden.encargado.id) : ''
    if (mode === 'editar' && encargado === original) return undefined
    return encargado ? Number(encargado) : null
  }

  // Envía la orden con `guardar(items, idEncargado)` → { ok, error }. Si falla (ej: no alcanzan los insumos),
  // el formulario sigue abierto con lo que se había elegido.
  const confirmar = async (guardar) => {
    if (items.length === 0 || guardando) return { ok: false }
    setGuardando(true)
    try {
      const res = await guardar(items, idEncargado())
      if (res.ok) setOpen(false)
      return res
    } finally {
      setGuardando(false)
    }
  }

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
      return [...prev, crearItem(nombre, unidades[nombre], idsProductos[nombre])]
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
    guardando,
    fechaSolicitud,
    fechaPrevista,
    encargado,
    setEncargado,
    productosFiltrados,
    unidades,
    abrirNueva,
    abrirEditar,
    cerrar,
    confirmar,
    agregarProducto,
    agregarPrimerCoincidente,
    quitarProducto,
    actualizarCantidad,
  }
}
