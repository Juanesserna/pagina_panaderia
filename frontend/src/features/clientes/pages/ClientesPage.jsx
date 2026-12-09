import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { usePuede } from '@features/auth/services/authService'
import { useState } from 'react'
import { Alert, Box, Button, Paper } from '@mui/material'
import { Users, UserCheck, UserRound } from 'lucide-react'

import useClientes from '../hooks/useClientes'
import ClientesToolbar from '../components/ClientesToolbar'
import ClientesTable from '../components/ClientesTable'
import ClienteFormDialog from '../components/ClienteFormDialog'
import ClienteDetailDialog from '../components/ClienteDetailDialog'

import { esClienteGenerico } from '../services/clientesService'
import { Pagination, KPIGrid, KPICard } from '@shared/ui'
import {
  NotificacionesContainer,
  useNotificaciones,
} from '@shared/notifications'

export default function ClientesPage() {
  const puedeClientes = usePuede('Clientes')
  const {
    clientes,
    estadisticas,
    totalFiltrados,
    page,
    pageSize,
    setPage,
    loading,
    submitting,
    error,
    search,
    setSearch,
    tipoDocumentoFiltro,
    setTipoDocumentoFiltro,
    cuentaFiltro,
    setCuentaFiltro,
    hayFiltrosActivos,
    limpiarFiltros,
    cargarClientes,
    agregarCliente,
    editarCliente,
  } = useClientes()

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [formDialog, setFormDialog] = useState(null)
  const [clienteDetalle, setClienteDetalle] = useState(null)

  const { notificaciones, mostrarNotificacion, cerrarNotificacion } = useNotificaciones({ deduplicar: true })

  async function handleSubmitForm(data) {
    if (!formDialog || submitting) return

    const esCreacion = formDialog.mode === 'create'
    if (esCreacion) {
      await agregarCliente(data)
    } else {
      await editarCliente(formDialog.cliente.id, data)
    }
    mostrarNotificacion('exito', esCreacion ? 'Cliente registrado correctamente.' : 'Cliente actualizado correctamente.')
    setFormDialog(null)
  }

  return (
    <Box sx={{ width: '100%', minWidth: 0 }}>
      {/* Indicadores generales del módulo. */}
      <Box sx={{ mb: 1.5 }}>
        <KPIGrid compact>
          <KPICard
            title="Total clientes"
            value={loading ? '—' : estadisticas.total}
            icon={<Users size={18} />}
            variant="accent"
            compact
          />

          <KPICard
            title="Con cuenta"
            value={loading ? '—' : estadisticas.conCuenta}
            icon={<UserCheck size={18} />}
            variant="success"
            compact
          />

          <KPICard
            title="Sin cuenta"
            value={loading ? '—' : estadisticas.sinCuenta}
            icon={<UserRound size={18} />}
            variant="info"
            compact
          />
        </KPIGrid>
      </Box>

      {error && !formDialog && !loading && (
        <Alert
          severity="error"
          sx={{ mb: 1.5 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={cargarClientes}
            >
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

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
        <ClientesToolbar
          search={search}
          onSearchChange={setSearch}
          onNuevoCliente={puedeClientes('Crear') ? () => { if (!loading && !submitting && !error) setFormDialog({ mode: 'create' }) } : undefined}
          creacionBloqueada={loading || submitting || Boolean(error)}
          filtersOpen={filtersOpen}
          onToggleFilters={() => setFiltersOpen(prev => !prev)}
          tipoDocumentoFiltro={tipoDocumentoFiltro}
          onTipoDocumentoFiltroChange={setTipoDocumentoFiltro}
          cuentaFiltro={cuentaFiltro}
          onCuentaFiltroChange={setCuentaFiltro}
          hayFiltrosActivos={hayFiltrosActivos}
          onLimpiarFiltros={limpiarFiltros}
        />

        {!error && <ClientesTable
          clientes={clientes}
          loading={loading}
          submitting={submitting}
          hayFiltrosActivos={hayFiltrosActivos}
          onVer={setClienteDetalle}
          onEditar={puedeClientes('Editar') ? cliente => {
            if (!esClienteGenerico(cliente) && !submitting) setFormDialog({ mode: 'edit', cliente })
          } : undefined}
        />}

        {!error && <Box
          sx={{
            px: 2.5,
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
        </Box>}
      </Paper>

      <ClienteFormDialog
        open={Boolean(formDialog)}
        mode={formDialog?.mode}
        initialData={formDialog?.cliente}
        onClose={() => {
          if (!submitting) setFormDialog(null)
        }}
        onSubmit={handleSubmitForm}
        onError={mensaje => mensaje
          ? mostrarNotificacion('error', 'Operación no permitida', mensaje)
          : mostrarNotificacion(MENSAJE_VALIDACION)}
        submitting={submitting}
      />

      <ClienteDetailDialog
        open={Boolean(clienteDetalle)}
        cliente={clienteDetalle}
        onClose={() => setClienteDetalle(null)}
      />

      <NotificacionesContainer notificaciones={notificaciones} onClose={cerrarNotificacion} />
    </Box>
  )
}
