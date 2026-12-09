import { filtrarBusquedaPorId } from '../../../shared/utils/busquedaPorId.js'
import {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from 'react'

import {
  fetchUsuarios,
  createUsuario,
  updateUsuario,
  toggleEstadoUsuario,
  reenviarInvitacion as reenviarInvitacionApi,
} from '../services/usuariosService'
import { fetchRoles } from '../../roles/services/rolesService'

const PAGE_SIZE = 6

export default function useUsuarios() {
  const [usuarios, setUsuarios] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [intentoCarga, setIntentoCarga] = useState(0)

  const [search, setSearch] = useState('')
  const [rolFiltro, setRolFiltro] = useState('Todos')
  const [estadoFiltro, setEstadoFiltro] = useState('Todos')
  const [perfilFiltro, setPerfilFiltro] = useState('Todos')
  const [page, setPage] = useState(1)

  const ejecutando = useRef(false)

  // Cargar los usuarios y sus relaciones actuales.
  useEffect(() => {
    let activo = true

    // Los roles se leen para mostrar los privilegios de cada cuenta (si falla, la lista igual carga)
    Promise.all([fetchUsuarios(), fetchRoles().catch(() => [])])
      .then(([data]) => {
        if (!activo) return

        setUsuarios(data)
        setError(null)
      })
      .catch((err) => {
        if (!activo) return

        setError(
          err.message || 'No se pudieron cargar los usuarios.'
        )
      })
      .finally(() => {
        if (activo) setLoading(false)
      })

    return () => {
      activo = false
    }
  }, [intentoCarga])

  function reintentarCarga() {
    setError(null)
    setLoading(true)
    setIntentoCarga(anterior => anterior + 1)
  }

  // Búsqueda y filtros.
  const usuariosFiltrados = useMemo(() => {
    const term = search.trim().toLowerCase()

    const filtrados = usuarios.filter(usuario => {
      const coincideRol =
        rolFiltro === 'Todos' || String(usuario.id_rol) === rolFiltro

      const coincideEstado =
        estadoFiltro === 'Todos' ||
        usuario.estado === estadoFiltro

      const coincidePerfil = perfilFiltro === 'Todos' || usuario.tipoPerfil === perfilFiltro

      return coincideRol && coincideEstado && coincidePerfil
    })
    return filtrarBusquedaPorId(filtrados, term, usuario => {
      const valoresBusqueda = [
        usuario.id,
        usuario.nombre,
        usuario.email,
        usuario.rol,
        usuario.documento,
        usuario.telefono,
        usuario.tipoPerfil,
      ]

      const coincideBusqueda =
        !term ||
        valoresBusqueda.some((valor) =>
          String(valor ?? '').toLowerCase().includes(term)
        )
      return coincideBusqueda
    })
  }, [usuarios, search, rolFiltro, estadoFiltro, perfilFiltro])

  // Paginación.
  const pageCount = Math.max(
    1,
    Math.ceil(usuariosFiltrados.length / PAGE_SIZE)
  )

  const paginaActual = Math.max(1, Math.min(page, pageCount))

  const usuariosPagina = useMemo(() => {
    const inicio = (paginaActual - 1) * PAGE_SIZE

    return usuariosFiltrados.slice(
      inicio,
      inicio + PAGE_SIZE
    )
  }, [usuariosFiltrados, paginaActual])

  // Indicadores calculados sobre todos los usuarios.
  const kpis = useMemo(() => {
    const activos = usuarios.filter(
      (usuario) => usuario.estado === 'Activo'
    ).length

    return {
      total: usuarios.length,
      activos,
      inactivos: usuarios.filter((usuario) => usuario.estado === 'Inactivo').length,
    }
  }, [usuarios])

  const cambiarBusqueda = useCallback((value) => {
    setSearch(value)
    setPage(1)
  }, [])

  const cambiarRolFiltro = useCallback((value) => {
    setRolFiltro(value)
    setPage(1)
  }, [])

  const cambiarEstadoFiltro = useCallback((value) => {
    setEstadoFiltro(value)
    setPage(1)
  }, [])

  const cambiarPerfilFiltro = useCallback(value => {
    setPerfilFiltro(value)
    setPage(1)
  }, [])

  const limpiarFiltros = useCallback(() => {
    setRolFiltro('Todos')
    setEstadoFiltro('Todos')
    setPerfilFiltro('Todos')
    setPage(1)
  }, [])

  const hayFiltrosActivos =
    rolFiltro !== 'Todos' || estadoFiltro !== 'Todos' || perfilFiltro !== 'Todos'

  // Centraliza el control de operaciones y evita envíos duplicados.
  const ejecutarOperacion = useCallback(async (operacion) => {
    if (ejecutando.current) {
      throw new Error('Ya hay una operación en proceso.')
    }

    ejecutando.current = true
    setSubmitting(true)

    try {
      return await operacion()
    } finally {
      ejecutando.current = false
      setSubmitting(false)
    }
  }, [])

  // Crear: agregar al final y mostrar el nuevo registro.
  const agregarUsuario = useCallback(
    (data) =>
      ejecutarOperacion(async () => {
        const resultado = await createUsuario(data)

        setUsuarios((prev) => [...prev, resultado.usuario])

        setSearch('')
        setRolFiltro('Todos')
        setEstadoFiltro('Todos')
        setPerfilFiltro('Todos')

        setPage(
          Math.max(
            1,
            Math.ceil((usuarios.length + 1) / PAGE_SIZE)
          )
        )

        return resultado
      }),
    [ejecutarOperacion, usuarios.length]
  )

  // Nuevo enlace de invitación para una cuenta pendiente
  const reenviarInvitacion = useCallback(
    (id) => ejecutarOperacion(() => reenviarInvitacionApi(id)),
    [ejecutarOperacion]
  )

  // Actualiza únicamente el registro modificado.
  const actualizarRegistro = useCallback((actualizado) => {
    setUsuarios((prev) =>
      prev.map((usuario) =>
        usuario.id === actualizado.id
          ? actualizado
          : usuario
      )
    )

    return actualizado
  }, [])

  // Editar usuario.
  const editarUsuario = useCallback(
    (id, data) =>
      ejecutarOperacion(async () => {
        const actualizado = await updateUsuario(id, data)

        return actualizarRegistro(actualizado)
      }),
    [ejecutarOperacion, actualizarRegistro]
  )

  // Activar o desactivar usuario.
  const cambiarEstado = useCallback(
    (id, estadoAnterior) =>
      ejecutarOperacion(async () => {
        const actualizado = await toggleEstadoUsuario(id, estadoAnterior)

        return actualizarRegistro(actualizado)
      }),
    [ejecutarOperacion, actualizarRegistro]
  )

  return {
    usuarios: usuariosPagina,
    totalFiltrados: usuariosFiltrados.length,

    page: paginaActual,
    pageCount,
    pageSize: PAGE_SIZE,
    setPage,

    loading,
    submitting,
    error,
    reintentarCarga,
    kpis,

    search,
    setSearch: cambiarBusqueda,

    rolFiltro,
    setRolFiltro: cambiarRolFiltro,

    estadoFiltro,
    setEstadoFiltro: cambiarEstadoFiltro,

    perfilFiltro,
    setPerfilFiltro: cambiarPerfilFiltro,

    hayFiltrosActivos,
    limpiarFiltros,

    agregarUsuario,
    editarUsuario,
    cambiarEstado,
    reenviarInvitacion,
  }
}
