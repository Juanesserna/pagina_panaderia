import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { usePuede } from '@features/auth/services/authService'
import { useState } from 'react'
import { Box, Paper, Alert, Button } from '@mui/material'
import { Users, UserCheck, UserRound } from 'lucide-react'

import useEmpleados from '../hooks/useEmpleados'
import EmpleadosToolbar from '../components/EmpleadosToolbar'
import EmpleadosTable from '../components/EmpleadosTable'
import EmpleadoFormDialog from '../components/EmpleadoFormDialog'
import EmpleadoDetailsDialog from '../components/EmpleadoDetailsDialog'

import ConfirmDialog from '@shared/components/ConfirmDialog'
import { Pagination, KPIGrid, KPICard } from '@shared/ui'

import {
  NotificacionesContainer,
  useNotificaciones,
} from '@shared/notifications'

export default function EmpleadosPage() {
  const puedeEmpleados = usePuede('Empleados')
  const {
    empleadosPaginados,
    totalEmpleados,
    estadisticas,
    page,
    pageSize,
    setPage,
    loading,
    submitting,
    error,
    search,
    setSearch,
    estadoFiltro,
    setEstadoFiltro,
    cuentaFiltro,
    setCuentaFiltro,
    hayFiltrosActivos,
    limpiarFiltros,
    cargarEmpleados,
    registrarEmpleado,
    actualizarEmpleado,
    cambiarEstado,
  } = useEmpleados()

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [formDialog, setFormDialog] = useState(null)
  const [empleadoDetalle, setEmpleadoDetalle] = useState(null)
  const [empleadoEstado, setEmpleadoEstado] = useState(null)
  const [errorEstado, setErrorEstado] = useState('')

  const { notificaciones, mostrarNotificacion, cerrarNotificacion } =
    useNotificaciones({ deduplicar: true })

  function abrirFormulario(mode, empleado = null) {
    if (loading || submitting || error) return

    setFormDialog({ mode, empleado })
  }

  function cerrarFormulario() {
    setFormDialog(null)
  }

  // Registrar o actualizar un empleado.
  async function handleSubmitForm(data) {
    if (!formDialog || submitting) return false

    const esCreacion = formDialog.mode === 'create'

    if (esCreacion) {
      await registrarEmpleado(data)
    } else {
      await actualizarEmpleado(formDialog.empleado.id, data)
    }
    mostrarNotificacion('exito', esCreacion ? 'Empleado registrado correctamente.' : 'Empleado actualizado correctamente.')
    cerrarFormulario()
  }

  async function confirmarEstado() {
    if (!empleadoEstado || submitting) return
    setErrorEstado('')
    try {
      const empleado = await cambiarEstado(empleadoEstado.id, empleadoEstado.estado)
      mostrarNotificacion('exito', empleado.estado === 'Activo' ? 'Empleado reactivado.' : 'Empleado desactivado.')
      setEmpleadoEstado(null)
    } catch (error) {
      setErrorEstado(error.message || 'No se pudo cambiar el estado laboral.')
    }
  }

  return (
    <Box sx={{ width: '100%', minWidth: 0, overflowX: 'hidden' }}>
      {/* Indicadores generales. */}
      <Box sx={{ mb: 1.5 }}>
        <KPIGrid compact>
          <KPICard
            compact
            title="Total empleados"
            value={loading ? '—' : estadisticas.total}
            icon={<Users size={18} />}
            variant="accent"
          />

          <KPICard
            compact
            title="Con cuenta"
            value={loading ? '—' : estadisticas.conCuenta}
            icon={<UserCheck size={18} />}
            variant="success"
          />

          <KPICard
            compact
            title="Empleados activos"
            value={loading ? '—' : estadisticas.activos}
            icon={<UserRound size={18} />}
            variant="info"
          />
        </KPIGrid>
      </Box>

      {/* Error de carga y opción de reintentar. */}
      {error && !loading && (
        <Alert
          severity="error"
          sx={{ mb: 1.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={cargarEmpleados}
              disabled={submitting}
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Listado principal. */}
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
        <EmpleadosToolbar
          search={search}
          onSearchChange={setSearch}
          onNuevoEmpleado={puedeEmpleados('Crear') ? () => abrirFormulario('create') : undefined}
          filtersOpen={filtersOpen}
          onToggleFilters={() =>
            setFiltersOpen(prev => !prev)
          }
          estadoFiltro={estadoFiltro}
          onEstadoFiltroChange={setEstadoFiltro}
          cuentaFiltro={cuentaFiltro}
          onCuentaFiltroChange={setCuentaFiltro}
          hayFiltrosActivos={hayFiltrosActivos}
          onLimpiarFiltros={limpiarFiltros}
        />

        {!error && <EmpleadosTable
          empleados={empleadosPaginados}
          loading={loading}
          submitting={submitting}
          onView={setEmpleadoDetalle}
          hayFiltrosActivos={hayFiltrosActivos}
          onCambiarEstado={puedeEmpleados('Cambiar estado') ? empleado => { setErrorEstado(''); setEmpleadoEstado(empleado) } : undefined}
          onEdit={puedeEmpleados('Editar') ? empleado =>
            abrirFormulario('edit', empleado) : undefined
          }
        />}

        {!error && <Box sx={{
          px: 2.5,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}>
          <Pagination
            page={page}
            total={totalEmpleados}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </Box>}
      </Paper>

      {/* El formulario gestiona sus propias confirmaciones. */}
      <EmpleadoFormDialog
        open={Boolean(formDialog)}
        empleado={formDialog?.empleado}
        submitting={submitting}
        onSubmit={handleSubmitForm}
        onCancel={cerrarFormulario}
        onError={mensaje => mensaje
          ? mostrarNotificacion('error', 'Operación no permitida', mensaje)
          : mostrarNotificacion(MENSAJE_VALIDACION)}
      />

      <EmpleadoDetailsDialog
        open={Boolean(empleadoDetalle)}
        empleado={empleadoDetalle}
        onClose={() => setEmpleadoDetalle(null)}
      />

      <ConfirmDialog
        open={Boolean(empleadoEstado)}
        onClose={() => { if (!submitting) setEmpleadoEstado(null) }}
        onConfirm={confirmarEstado}
        title={empleadoEstado?.estado === 'Activo' ? '¿Desactivar empleado?' : '¿Reactivar empleado?'}
        variant={empleadoEstado?.estado === 'Activo' ? 'deactivate' : 'activate'}
        confirmColor={empleadoEstado?.estado === 'Activo' ? 'warning' : 'primary'}
        confirmText={empleadoEstado?.estado === 'Activo' ? 'Desactivar' : 'Reactivar'}
        description={empleadoEstado && (
          <>
            Estás a punto de cambiar el estado laboral a {empleadoEstado.estado === 'Activo' ? 'Inactivo' : 'Activo'}.
            <br />
            <strong>{empleadoEstado.nombre}</strong>
            <br />
            {empleadoEstado.estado === 'Activo'
              ? 'Dejará de estar disponible para nuevas asignaciones y su información histórica se conservará.' +
                (empleadoEstado.id_usuario == null ? '' : ' Su cuenta se conservará y el acceso estará bloqueado mientras siga laboralmente inactivo.')
              : 'Volverá a estar disponible para nuevas asignaciones.' +
                (empleadoEstado.id_usuario == null ? '' : ' El acceso seguirá dependiendo del estado de su cuenta y de su rol.')}
          </>
        )}
        loading={submitting}
        errorText={errorEstado}
      />

      <NotificacionesContainer
        notificaciones={notificaciones}
        onClose={cerrarNotificacion}
      />
    </Box>
  )
}
