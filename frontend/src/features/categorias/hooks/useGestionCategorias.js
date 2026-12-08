import { useState } from 'react'

// Estado de los modales de la página de categorías, con sus acciones.
// Cada acción guarda en el backend: si sale bien avisa y cierra el modal; si falla, avisa
// con el mensaje del servidor y deja el modal abierto para corregir.
export function useGestionCategorias({
  allCategorias,
  crear,
  editar,
  cambiarEstado,
  eliminar,
  notificar,
}) {
  const [nuevaAbierto, setNuevaAbierto] = useState(false)
  const [editarAbierto, setEditarAbierto] = useState(false)
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null)
  const [eliminarAbierto, setEliminarAbierto] = useState(false)
  const [categoriaAEliminar, setCategoriaAEliminar] = useState(null)
  const [categoriaCambioEstado, setCategoriaCambioEstado] = useState(null)
  const [procesando, setProcesando] = useState(false)

  // Ejecuta una acción del backend y devuelve true si salió bien.
  const ejecutar = async (accion, tituloExito, mensajeExito, tituloError) => {
    setProcesando(true)
    try {
      await accion()
      notificar('exito', tituloExito, mensajeExito)
      return true
    } catch (err) {
      notificar('error', tituloError, err.message)
      return false
    } finally {
      setProcesando(false)
    }
  }

  const abrirNueva = () => setNuevaAbierto(true)
  const cerrarNueva = () => setNuevaAbierto(false)
  const guardarNueva = async (datos) => {
    const ok = await ejecutar(
      () => crear(datos),
      'Categoría creada',
      `"${datos.nombre}" se guardó correctamente.`,
      'No se pudo crear la categoría'
    )
    if (ok) setNuevaAbierto(false)
    return ok
  }

  const abrirCambioEstado = (categoria) => setCategoriaCambioEstado(categoria)
  const cerrarCambioEstado = () => setCategoriaCambioEstado(null)
  const confirmarCambioEstado = async (estado) => {
    const categoria = categoriaCambioEstado
    if (estado === categoria.estado) {
      setCategoriaCambioEstado(null)
      return true
    }
    const ok = await ejecutar(
      () => cambiarEstado(categoria.id, estado),
      'Estado actualizado',
      `"${categoria.nombre}" ahora está ${estado.toLowerCase()}.`,
      'No se pudo cambiar el estado'
    )
    if (ok) setCategoriaCambioEstado(null)
    return ok
  }

  const abrirEditar = (id) => {
    setCategoriaSeleccionada(allCategorias.find((c) => c.id === id))
    setEditarAbierto(true)
  }
  const cerrarEditar = () => {
    setEditarAbierto(false)
    setCategoriaSeleccionada(null)
  }
  const guardarEdicion = async (id, datosActualizados) => {
    const ok = await ejecutar(
      () => editar(id, datosActualizados),
      'Categoría actualizada',
      `"${datosActualizados.nombre}" se guardó correctamente.`,
      'No se pudo actualizar la categoría'
    )
    if (ok) cerrarEditar()
    return ok
  }

  const abrirEliminar = (id) => {
    setCategoriaAEliminar(allCategorias.find((c) => c.id === id))
    setEliminarAbierto(true)
  }
  const cerrarEliminar = () => {
    setEliminarAbierto(false)
    setCategoriaAEliminar(null)
  }
  const confirmarEliminar = async () => {
    if (!categoriaAEliminar) return false
    const ok = await ejecutar(
      () => eliminar(categoriaAEliminar.id),
      'Categoría eliminada',
      `"${categoriaAEliminar.nombre}" se eliminó.`,
      'No se pudo eliminar la categoría'
    )
    // Si falla (por ejemplo, tiene productos o insumos) se cierra igual: el aviso explica qué hacer.
    cerrarEliminar()
    return ok
  }

  return {
    nuevaAbierto,
    editarAbierto,
    eliminarAbierto,
    categoriaSeleccionada,
    categoriaAEliminar,
    categoriaCambioEstado,
    procesando,
    abrirNueva,
    cerrarNueva,
    guardarNueva,
    abrirCambioEstado,
    cerrarCambioEstado,
    confirmarCambioEstado,
    abrirEditar,
    cerrarEditar,
    guardarEdicion,
    abrirEliminar,
    cerrarEliminar,
    confirmarEliminar,
  }
}
