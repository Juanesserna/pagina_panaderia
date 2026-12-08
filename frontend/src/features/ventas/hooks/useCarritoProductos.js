import { useMemo, useRef, useState } from 'react'
import { contieneCaracterEspecial, normalizarTexto, productoSinStock } from '../utils/ventasHelpers'

// Catálogo + productos elegidos de una venta o un pedido.
// pedirCatalogo(): promesa con [{ id, nombre, precio, stock }].
// limitarAlStock: la venta no deja pedir más de lo que hay; el pedido sí (se fabrica por encargo).
export function useCarritoProductos({ pedirCatalogo, limitarAlStock, mostrarNotificacion }) {
  const [catalogo, setCatalogo] = useState([])
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false)
  const [items, setItems] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const tuvoCaracterEspecialRef = useRef(false)

  // Catálogo filtrado por el buscador (ignora mayúsculas y tildes)
  const productosFiltrados = useMemo(() => {
    const q = normalizarTexto(busqueda).trim()
    if (!q) return catalogo
    return catalogo.filter((p) => normalizarTexto(p.nombre).includes(q))
  }, [catalogo, busqueda])

  const total = items.reduce((s, i) => s + i.cantidad * i.precio, 0)

  const cargarCatalogo = async () => {
    setCargandoCatalogo(true)
    try {
      setCatalogo(await pedirCatalogo())
    } catch (error) {
      mostrarNotificacion('error', 'No se cargó el catálogo', error.message)
    } finally {
      setCargandoCatalogo(false)
    }
  }

  const reiniciar = () => {
    setItems([])
    setBusqueda('')
    tuvoCaracterEspecialRef.current = false
    cargarCatalogo()
  }

  const onBusquedaChange = (valor) => {
    const tieneEspecial = contieneCaracterEspecial(valor)
    if (tieneEspecial && !tuvoCaracterEspecialRef.current) {
      mostrarNotificacion('advertencia', 'Carácter no permitido', 'Evita usar símbolos especiales en el buscador de productos')
    }
    tuvoCaracterEspecialRef.current = tieneEspecial
    setBusqueda(valor)
  }

  const avisarStock = (producto) =>
    mostrarNotificacion('advertencia', 'Stock insuficiente', `De ${producto.nombre} solo hay ${producto.stock} disponibles`)

  // Agrega 1 unidad (la cantidad se modifica solo en el resumen). Devuelve true si se agregó.
  const agregarProducto = (producto) => {
    if (!producto) return false
    if (limitarAlStock && productoSinStock(producto)) {
      mostrarNotificacion('error', 'Sin stock disponible', `${producto.nombre} no cuenta con stock disponible`)
      return false
    }
    const existente = items.find((i) => i.idProducto === producto.id)
    if (limitarAlStock && existente && existente.cantidad + 1 > producto.stock) {
      avisarStock(producto)
      return false
    }
    setItems((prev) =>
      existente
        ? prev.map((i) => (i.idProducto === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i))
        : [...prev, { idProducto: producto.id, nombre: producto.nombre, precio: producto.precio, stock: producto.stock, cantidad: 1 }]
    )
    return true
  }

  // Agrega el primer producto que coincide con la búsqueda
  const agregarPrimeraCoincidencia = () => {
    if (agregarProducto(productosFiltrados[0])) setBusqueda('')
  }

  const quitarProducto = (idProducto) => setItems((prev) => prev.filter((i) => i.idProducto !== idProducto))

  const actualizarCantidad = (idProducto, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      quitarProducto(idProducto)
      return
    }
    const item = items.find((i) => i.idProducto === idProducto)
    if (limitarAlStock && item && nuevaCantidad > item.stock) {
      avisarStock(item)
      return
    }
    setItems((prev) => prev.map((i) => (i.idProducto === idProducto ? { ...i, cantidad: nuevaCantidad } : i)))
  }

  // Líneas para el backend
  const lineas = () => items.map((i) => ({ idProducto: i.idProducto, cantidad: i.cantidad }))

  return {
    cargandoCatalogo,
    cargarCatalogo,
    productosFiltrados,
    busqueda,
    onBusquedaChange,
    items,
    total,
    lineas,
    reiniciar,
    agregarProducto,
    agregarPrimeraCoincidencia,
    quitarProducto,
    actualizarCantidad,
  }
}
