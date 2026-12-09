import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { useEffect, useState } from 'react'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'

import useUsuarios from '../hooks/useUsuarios'
import UsuariosAlert from '../components/UsuariosAlert'
import UsuariosKpis from '../components/UsuariosKpis'
import UsuariosToolbar from '../components/UsuariosToolbar'
import UsuariosTable from '../components/UsuariosTable'
import UsuarioFormDialog from '../components/UsuarioFormDialog'
import UsuarioDetailDialog from '../components/UsuarioDetailDialog'
import CambiarEstadoUsuarioDialog from '../components/DeleteUserDialog'
import InvitacionDialog from '../components/InvitacionDialog'
import { usePuede } from '@features/auth/services/authService'

import { Button, Pagination } from '@shared/ui'
import {
  NotificacionesContainer,
  useNotificaciones,
} from '@shared/notifications'

export default function UsuariosPage() {
  const {
    usuarios,
    totalFiltrados,
    page,
    pageSize,
    setPage,
    loading,
    submitting,
    error,
    reintentarCarga,
    kpis,
    search,
    setSearch,
    rolFiltro,
    setRolFiltro,
    estadoFiltro,
    setEstadoFiltro,
    perfilFiltro,
    setPerfilFiltro,
    hayFiltrosActivos,
    limpiarFiltros,
    agregarUsuario,
    editarUsuario,
    cambiarEstado,
    reenviarInvitacion,
  } = useUsuarios()
  const puedeUsuarios = usePuede('Usuarios')

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [formDialog, setFormDialog] = useState(null)
  const [usuarioDetalle, setUsuarioDetalle] = useState(null)
  const [usuarioCambioEstado, setUsuarioCambioEstado] = useState(null)
  // Enlace de invitación recién generado: { usuario, enlace, correoEnviado }
  const [invitacion, setInvitacion] = useState(null)

  const { notificaciones, mostrarNotificacion, cerrarNotificacion } =
    useNotificaciones({ deduplicar: true })

  // Notificar errores durante la carga inicial.
  useEffect(() => {
    if (error) {
      mostrarNotificacion('error', error)
    }
  }, [error, mostrarNotificacion])

  // Crear o actualizar una cuenta.
  async function handleSubmitForm(data) {
    if (submitting || !formDialog) return

    const esCreacion = formDialog.mode === 'create'
    if (esCreacion) {
      const { usuario, enlace, correoEnviado } = await agregarUsuario(data)
      setFormDialog(null)
      setInvitacion({ usuario, enlace, correoEnviado, nueva: true })
      return
    }

    await editarUsuario(formDialog.usuario.id, data)
    mostrarNotificacion('exito', 'Usuario actualizado correctamente.')
    setFormDialog(null)
  }

  // Genera un enlace nuevo (el anterior deja de servir) y lo muestra para copiarlo
  async function handleInvitar(usuario) {
    if (submitting) return
    try {
      const { enlace, correoEnviado } = await reenviarInvitacion(usuario.id)
      setInvitacion({ usuario, enlace, correoEnviado, nueva: false })
    } catch (err) {
      mostrarNotificacion('error', 'No se pudo enviar la invitación', err.message)
    }
  }

  async function handleCambiarEstado(id, estadoAnterior) {
    if (submitting) return

    const actualizado = await cambiarEstado(id, estadoAnterior)
    mostrarNotificacion(
      'exito',
      actualizado.estado === 'Activo' ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.'
    )
    setUsuarioCambioEstado(null)
  }

  function abrirFormulario(mode, usuario = null) {
    if (loading || submitting || error) return

    setFormDialog({ mode, usuario })
  }

  function cerrarFormulario() {
    if (!submitting) setFormDialog(null)
  }

  function abrirCambioEstado(usuario) {
    if (!loading && !submitting) {
      setUsuarioCambioEstado(usuario)
    }
  }

  function cerrarCambioEstado() {
    if (!submitting) setUsuarioCambioEstado(null)
  }

  return (
    <Box
      sx={{
        width: '100%',
        minWidth: 0,
        overflowX: 'hidden',
      }}
    >
      <Typography component="h1" variant="h5" sx={{ mb: 1 }}>Gestión de usuarios</Typography>
      <UsuariosKpis kpis={kpis} />

      <Paper
        variant="outlined"
        sx={{
          borderColor: 'divider',
          borderRadius: 3,
          overflow: 'hidden',
          width: '100%',
          minWidth: 0,
        }}
      >
        <UsuariosToolbar
          search={search}
          onSearchChange={setSearch}
          onNuevoUsuario={puedeUsuarios('Crear') ? () => abrirFormulario('create') : undefined}
          creacionBloqueada={loading || submitting || Boolean(error)}
          filtersOpen={filtersOpen}
          onToggleFilters={() =>
            setFiltersOpen((prev) => !prev)
          }
          rolFiltro={rolFiltro}
          onRolFiltroChange={setRolFiltro}
          estadoFiltro={estadoFiltro}
          onEstadoFiltroChange={setEstadoFiltro}
          perfilFiltro={perfilFiltro}
          onPerfilFiltroChange={setPerfilFiltro}
          hayFiltrosActivos={hayFiltrosActivos}
          onLimpiarFiltros={limpiarFiltros}
        />

        {error ? (
          <UsuariosAlert
            severity="error"
            sx={{ m: 1.5 }}
            action={<Button size="sm" variant="secondary" onClick={reintentarCarga}>Reintentar</Button>}
          >
            {error}
          </UsuariosAlert>
        ) : (
          <>
            <UsuariosTable
              usuarios={usuarios}
              loading={loading}
              submitting={submitting}
              onVer={setUsuarioDetalle}
              onEditar={puedeUsuarios('Editar') ? (usuario) => abrirFormulario('edit', usuario) : undefined}
              onCambiarEstado={puedeUsuarios('Cambiar estado') ? abrirCambioEstado : undefined}
              onInvitar={puedeUsuarios('Crear') ? handleInvitar : undefined}
              hayBusquedaOFiltros={Boolean(search.trim()) || hayFiltrosActivos}
            />

            <Box
              sx={{
                px: 1.5,
                borderTop: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Pagination
                page={page}
                total={totalFiltrados}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </Box>
          </>
        )}
      </Paper>

      <UsuarioFormDialog
        open={Boolean(formDialog)}
        mode={formDialog?.mode}
        initialData={formDialog?.usuario}
        onClose={cerrarFormulario}
        onSubmit={handleSubmitForm}
        onError={mensaje => mensaje
          ? mostrarNotificacion('error', 'Operación no permitida', mensaje)
          : mostrarNotificacion(MENSAJE_VALIDACION)}
        submitting={submitting}
      />

      <UsuarioDetailDialog
        open={Boolean(usuarioDetalle)}
        usuario={usuarioDetalle}
        onClose={() => setUsuarioDetalle(null)}
      />

      <CambiarEstadoUsuarioDialog
        key={usuarioCambioEstado?.id}
        open={Boolean(usuarioCambioEstado)}
        usuario={usuarioCambioEstado}
        onClose={cerrarCambioEstado}
        onCambiarEstado={handleCambiarEstado}
      />

      <InvitacionDialog
        invitacion={invitacion}
        onClose={() => setInvitacion(null)}
      />

      <NotificacionesContainer
        notificaciones={notificaciones}
        onClose={cerrarNotificacion}
      />
    </Box>
  )
}
