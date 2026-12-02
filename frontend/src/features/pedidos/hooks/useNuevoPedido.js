import { useMemo, useRef, useState } from 'react'
import { ordenesService } from '@features/produccion/services/ordenesService'
import { pedidosService } from '../services/pedidosService'
import {
  contieneCaracterEspecial,
  errorEntrega,
  fechaDesdeCampo,
  fechaHoyFormateada,
  horaActualFormateada,
  normalizarTexto,
  productoSinStock,
  siguienteIdPedido,
} from '../utils/pedidosHelpers'

// Modal "Nuevo pedido" estructurado idénticamente a useNuevaVenta.
// onPedidoCreado(pedido): lo agrega al listado (usePedidos.agregarPedido).
export function useNuevoPedido({ pedidos = [], onPedidoCreado, mostrarNotificacion } = {}) {
  const [abierto, setAbierto] = useState(false)
  const [items, setItems] = useState([])
  const [id, setId] = useState('')
  const [fecha, setFecha] = useState('')
  const [hora, setHora] = useState('')
  const [cliente, setCliente] = useState(null)
  const [metodo, setMetodo] = useState('transferencia')
  const [pagoDividido, setPagoDividido] = useState(false) // false = pago único (100%) · true = 2 abonos del 50%
  const [fechaEntrega, setFechaEntrega] = useState('') // "YYYY-MM-DD"
  const [horaEntrega, setHoraEntrega] = useState('') // "HH:mm"
  const [aperturaMs, setAperturaMs] = useState(0)
  const [busqueda, setBusqueda] = useState('')

  const clienteTuvoCaracterEspecialRef = useRef(false)
  const productoTuvoCaracterEspecialRef = useRef(false)

  const clientes = useMemo(() => pedidosService.listarClientes(), [])
  const catalogo = useMemo(() => pedidosService.listarProductos(), [])

  // Catálogo filtrado por el buscador (ignora mayúsculas y tildes)
  const productosFiltrados = useMemo(() => {
    const q = normalizarTexto(busqueda).trim()
    if (!q) return catalogo
    return catalogo.filter((p) => normalizarTexto(p.nombre).includes(q))
  }, [catalogo, busqueda])

  const total = items.reduce((s, i) => s + i.cantidad * i.precio, 0)
  const errorFechaEntrega = errorEntrega(fechaEntrega, horaEntrega, aperturaMs)
  const puedeRegistrar = items.length > 0 && Boolean(cliente) && !errorFechaEntrega

  // Minutos que faltarían para cumplir con la entrega si se produjera desde ya (0 = alcanza).
  const minutosFaltantes =
    errorFechaEntrega || items.length === 0
      ? 0
      : ordenesService.planificar(items, `${fechaDesdeCampo(fechaEntrega)} ${horaEntrega}`, aperturaMs).minutosFaltantes

  // Avisa cuando el texto contiene símbolos especiales
  const validarCaracterEspecial = (valor, ref) => {
    const tieneEspecial = contieneCaracterEspecial(valor)
    if (tieneEspecial && !ref.current) {
      if (typeof mostrarNotificacion === 'function') {
        mostrarNotificacion('advertencia', 'Carácter no permitido', 'Evita usar símbolos especiales en el formulario de pedidos')
      }
    }
    ref.current = tieneEspecial
  }

  const onClienteInputChange = (valor) => validarCaracterEspecial(valor, clienteTuvoCaracterEspecialRef)

  const onBusquedaChange = (valor) => {
    validarCaracterEspecial(valor, productoTuvoCaracterEspecialRef)
    setBusqueda(valor)
  }

  const resetFormulario = () => {
    setItems([])
    setCliente(null)
    setMetodo('transferencia')
    setPagoDividido(false)
    setFechaEntrega('')
    setHoraEntrega('')
    setBusqueda('')
    clienteTuvoCaracterEspecialRef.current = false
    productoTuvoCaracterEspecialRef.current = false
  }

  const abrir = () => {
    resetFormulario()
    setId(siguienteIdPedido(pedidos))
    setFecha(fechaHoyFormateada())
    setHora(horaActualFormateada())
    setAperturaMs(Date.now())
    setAbierto(true)
  }

  const cerrar = () => setAbierto(false)

  // Agrega 1 unidad (la cantidad se modifica en el resumen). Devuelve true si se agregó.
  const agregarProducto = (producto) => {
    if (!producto) return false

    if (productoSinStock(producto)) {
      if (typeof mostrarNotificacion === 'function') {
        mostrarNotificacion('error', 'Sin stock disponible', `${producto.nombre} no cuenta con stock disponible`)
      }
      return false
    }

    setItems((prev) => {
      const existente = prev.find((i) => i.nombre === producto.nombre)
      if (existente) {
        return prev.map((i) => (i.nombre === producto.nombre ? { ...i, cantidad: i.cantidad + 1 } : i))
      }
      return [...prev, { nombre: producto.nombre, cantidad: 1, precio: producto.precio }]
    })
    return true
  }

  // Agrega el primer producto que coincide con la búsqueda
  const agregarPrimeraCoincidencia = () => {
    if (agregarProducto(productosFiltrados[0])) setBusqueda('')
  }

  const quitarProducto = (nombre) => setItems((prev) => prev.filter((i) => i.nombre !== nombre))

  const actualizarCantidad = (nombre, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      quitarProducto(nombre)
      return
    }
    setItems((prev) => prev.map((i) => (i.nombre === nombre ? { ...i, cantidad: nuevaCantidad } : i)))
  }

  const confirmar = () => {
    if (!puedeRegistrar) return
    const errorActual = errorEntrega(fechaEntrega, horaEntrega)
    if (errorActual) {
      mostrarNotificacion?.('error', 'Fecha de entrega no válida', errorActual)
      return
    }
    const usuario = pedidosService.obtenerUsuarioActual()
    const nuevoPedido = {
      id,
      usuario: usuario.nombre,
      empleado: { nombre: usuario.nombre, documento: usuario.nit },
      cliente: cliente.nombre || 'Cliente no especificado',
      nit: cliente.nit,
      origen: 'manual',
      canal: 'encargo', // todo pedido es un encargo
      pagoUnico: !pagoDividido,
      productos: items.reduce((s, i) => s + i.cantidad, 0),
      total,
      estado: 'pendiente', // Tarea 2: Estado inicial predeterminado
      metodo,
      fecha,
      hora,
      fechaEntrega: fechaDesdeCampo(fechaEntrega),
      horaEntrega,
      items,
      abonos: [],
      notas: '',
    }

    onPedidoCreado?.(nuevoPedido)
    setAbierto(false)
    if (typeof mostrarNotificacion === 'function') {
      mostrarNotificacion('exito', 'Pedido registrado', `El pedido ${nuevoPedido.id} se creó exitosamente con estado Pendiente`)
    }
  }

  return {
    abierto,
    abrir,
    cerrar,
    // formulario
    id,
    fecha,
    hora,
    cliente,
    setCliente,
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
    busqueda,
    onBusquedaChange,
    onClienteInputChange,
    // datos
    clientes,
    productosFiltrados,
    items,
    total,
    puedeRegistrar,
    // acciones
    agregarProducto,
    agregarPrimeraCoincidencia,
    quitarProducto,
    actualizarCantidad,
    confirmar,
  }
}
