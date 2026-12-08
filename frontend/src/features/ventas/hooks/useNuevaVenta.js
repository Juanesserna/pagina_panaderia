import { useEffect, useMemo, useRef, useState } from 'react'
import { ventasPanelService } from '../services/ventasPanelService'
import { contieneCaracterEspecial, etiquetaDeCliente, fechaHoyFormateada, horaActualFormateada, normalizarTexto, productoSinStock } from '../utils/ventasHelpers'

const ESPERA_BUSQUEDA_MS = 300
const CLIENTE_VACIO = { nombre: '', tipoDocumento: 'CC', numeroDocumento: '' }

// Modal "Nueva venta" (venta presencial). El id, la fecha y el precio los pone el backend;
// sin cliente se registra al cliente genérico (NN).
export function useNuevaVenta({ mostrarNotificacion }) {
  const [abierto, setAbierto] = useState(false)
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [catalogo, setCatalogo] = useState([])
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false)
  const [items, setItems] = useState([])
  const [metodo, setMetodo] = useState('efectivo')
  const [busqueda, setBusqueda] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Cliente: se busca en el backend mientras se escribe
  const [cliente, setCliente] = useState(null)
  const [textoCliente, setTextoCliente] = useState('')
  const [clientes, setClientes] = useState([])
  const [nuevoCliente, setNuevoCliente] = useState(null) // { nombre, tipoDocumento, numeroDocumento, error, guardando }

  const clienteTuvoCaracterEspecialRef = useRef(false)
  const productoTuvoCaracterEspecialRef = useRef(false)

  // Con un cliente elegido el campo muestra su etiqueta: eso no se busca (se listan todos)
  const terminoCliente = cliente && textoCliente === etiquetaDeCliente(cliente) ? '' : textoCliente.trim()

  useEffect(() => {
    if (!abierto) return undefined
    let vigente = true
    const espera = setTimeout(() => {
      ventasPanelService
        .buscarClientes(terminoCliente)
        .then((lista) => vigente && setClientes(lista))
        .catch(() => vigente && setClientes([]))
    }, ESPERA_BUSQUEDA_MS)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [abierto, terminoCliente])

  // Catálogo filtrado por el buscador (ignora mayúsculas y tildes)
  const productosFiltrados = useMemo(() => {
    const q = normalizarTexto(busqueda).trim()
    if (!q) return catalogo
    return catalogo.filter((p) => normalizarTexto(p.nombre).includes(q))
  }, [catalogo, busqueda])

  const total = items.reduce((s, i) => s + i.cantidad * i.precio, 0)
  const puedeRegistrar = items.length > 0 && !guardando

  // Avisa una sola vez cuando el texto pasa a contener símbolos especiales
  const validarCaracterEspecial = (valor, ref) => {
    const tieneEspecial = contieneCaracterEspecial(valor)
    if (tieneEspecial && !ref.current) {
      mostrarNotificacion('advertencia', 'Carácter no permitido', 'Evita usar símbolos especiales en el formulario de ventas')
    }
    ref.current = tieneEspecial
  }

  // El aviso de símbolos solo aplica a lo que escribe la persona (no al texto que pone el Autocomplete al elegir)
  const onClienteInputChange = (valor, motivo) => {
    if (motivo === 'input') validarCaracterEspecial(valor, clienteTuvoCaracterEspecialRef)
    setTextoCliente(valor)
  }

  const onBusquedaChange = (valor) => {
    validarCaracterEspecial(valor, productoTuvoCaracterEspecialRef)
    setBusqueda(valor)
  }

  const cargarCatalogo = async () => {
    setCargandoCatalogo(true)
    try {
      setCatalogo(await ventasPanelService.catalogo())
    } catch (error) {
      mostrarNotificacion('error', 'No se cargó el catálogo', error.message)
    } finally {
      setCargandoCatalogo(false)
    }
  }

  const abrir = () => {
    setItems([])
    setCliente(null)
    setTextoCliente('')
    setMetodo('efectivo')
    setBusqueda('')
    setGuardando(false)
    setNuevoCliente(null)
    clienteTuvoCaracterEspecialRef.current = false
    productoTuvoCaracterEspecialRef.current = false
    setFecha(fechaHoyFormateada())
    setHora(horaActualFormateada())
    setAbierto(true)
    cargarCatalogo()
  }

  const cerrar = () => setAbierto(false)

  const avisarStock = (producto) =>
    mostrarNotificacion('advertencia', 'Stock insuficiente', `De ${producto.nombre} solo hay ${producto.stock} disponibles`)

  // Agrega 1 unidad (la cantidad se modifica solo en el resumen). Devuelve true si se agregó.
  const agregarProducto = (producto) => {
    if (!producto) return false
    if (productoSinStock(producto)) {
      mostrarNotificacion('error', 'Sin stock disponible', `${producto.nombre} no cuenta con stock disponible`)
      return false
    }
    const existente = items.find((i) => i.idProducto === producto.id)
    if (existente && existente.cantidad + 1 > producto.stock) {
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
    if (item && nuevaCantidad > item.stock) {
      avisarStock(item)
      return
    }
    setItems((prev) => prev.map((i) => (i.idProducto === idProducto ? { ...i, cantidad: nuevaCantidad } : i)))
  }

  const confirmar = async () => {
    if (!puedeRegistrar) return
    setGuardando(true)
    const res = await ventasPanelService.crear({
      idCliente: cliente?.id,
      metodo,
      items: items.map((i) => ({ idProducto: i.idProducto, cantidad: i.cantidad })),
    })
    setGuardando(false)
    if (!res.ok) {
      mostrarNotificacion('error', 'No se registró la venta', res.error)
      // El stock pudo cambiar en otra caja: se vuelve a pedir
      cargarCatalogo()
      return
    }
    setAbierto(false)
    mostrarNotificacion('exito', 'Venta registrada', `La venta ${res.venta.id} se creó correctamente`)
  }

  // ---- Cliente nuevo (desde el buscador) ----

  // Lo escrito en el buscador se usa como documento si son solo dígitos; si no, como nombre
  const abrirNuevoCliente = (texto = '') => {
    const limpio = texto.trim()
    const esDocumento = /^\d+$/.test(limpio)
    setNuevoCliente({ ...CLIENTE_VACIO, [esDocumento ? 'numeroDocumento' : 'nombre']: limpio, error: null, guardando: false })
  }

  const cambiarNuevoCliente = (campo, valor) => setNuevoCliente((prev) => ({ ...prev, [campo]: valor, error: null }))

  const cancelarNuevoCliente = () => setNuevoCliente(null)

  const guardarNuevoCliente = async () => {
    if (!nuevoCliente || nuevoCliente.guardando) return
    setNuevoCliente((prev) => ({ ...prev, guardando: true }))
    const res = await ventasPanelService.crearCliente(nuevoCliente)
    if (!res.ok) {
      setNuevoCliente((prev) => ({ ...prev, guardando: false, error: res.error }))
      return
    }
    setCliente(res.cliente)
    setTextoCliente(etiquetaDeCliente(res.cliente))
    setNuevoCliente(null)
    mostrarNotificacion('exito', 'Cliente creado', `${res.cliente.nombre} quedó seleccionado para esta venta`)
  }

  return {
    abierto,
    abrir,
    cerrar,
    // formulario
    fecha,
    hora,
    cliente,
    setCliente,
    textoCliente,
    metodo,
    setMetodo,
    busqueda,
    onBusquedaChange,
    onClienteInputChange,
    // datos
    clientes,
    cargandoCatalogo,
    productosFiltrados,
    items,
    total,
    puedeRegistrar,
    guardando,
    // acciones
    agregarProducto,
    agregarPrimeraCoincidencia,
    quitarProducto,
    actualizarCantidad,
    confirmar,
    // cliente nuevo
    nuevoCliente,
    abrirNuevoCliente,
    cambiarNuevoCliente,
    cancelarNuevoCliente,
    guardarNuevoCliente,
  }
}
