import { useEffect, useRef, useState } from 'react'
import { ventasPanelService } from '../services/ventasPanelService'
import { contieneCaracterEspecial, etiquetaDeCliente } from '../utils/ventasHelpers'

const ESPERA_BUSQUEDA_MS = 300
const CLIENTE_VACIO = { nombre: '', tipoDocumento: 'CC', numeroDocumento: '' }

// Cliente de una venta o un pedido: se busca en el backend mientras se escribe y, si no existe,
// se crea ahí mismo (nombre y documento). Lo usan Nueva venta y Nuevo pedido.
// conGenerico: false oculta al cliente genérico (NN) — un pedido necesita un cliente identificado.
export function useBuscadorCliente({ activo, mostrarNotificacion, conGenerico = true }) {
  const [cliente, setCliente] = useState(null)
  const [textoCliente, setTextoCliente] = useState('')
  const [encontrados, setEncontrados] = useState([])
  const [nuevoCliente, setNuevoCliente] = useState(null) // { nombre, tipoDocumento, numeroDocumento, error, guardando }
  const tuvoCaracterEspecialRef = useRef(false)

  // Con un cliente elegido el campo muestra su etiqueta: eso no se busca (se listan todos)
  const termino = cliente && textoCliente === etiquetaDeCliente(cliente) ? '' : textoCliente.trim()

  useEffect(() => {
    if (!activo) return undefined
    let vigente = true
    const espera = setTimeout(() => {
      ventasPanelService
        .buscarClientes(termino)
        .then((lista) => vigente && setEncontrados(lista))
        .catch(() => vigente && setEncontrados([]))
    }, ESPERA_BUSQUEDA_MS)
    return () => {
      vigente = false
      clearTimeout(espera)
    }
  }, [activo, termino])

  const clientes = conGenerico ? encontrados : encontrados.filter((c) => !c.generico)

  // El aviso de símbolos solo aplica a lo que escribe la persona (no al texto que pone el Autocomplete al elegir)
  const onClienteInputChange = (valor, motivo) => {
    if (motivo === 'input') {
      const tieneEspecial = contieneCaracterEspecial(valor)
      if (tieneEspecial && !tuvoCaracterEspecialRef.current) {
        mostrarNotificacion('advertencia', 'Carácter no permitido', 'Evita usar símbolos especiales en el buscador de clientes')
      }
      tuvoCaracterEspecialRef.current = tieneEspecial
    }
    setTextoCliente(valor)
  }

  const reiniciar = () => {
    setCliente(null)
    setTextoCliente('')
    setNuevoCliente(null)
    tuvoCaracterEspecialRef.current = false
  }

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
    mostrarNotificacion('exito', 'Cliente creado', `${res.cliente.nombre} quedó seleccionado`)
  }

  return {
    cliente,
    setCliente,
    textoCliente,
    clientes,
    onClienteInputChange,
    reiniciar,
    nuevoCliente,
    abrirNuevoCliente,
    cambiarNuevoCliente,
    cancelarNuevoCliente,
    guardarNuevoCliente,
  }
}
