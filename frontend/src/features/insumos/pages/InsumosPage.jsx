import { useState } from 'react'
import { Box, Divider, Stack, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { IconPlus, IconFilter } from '@tabler/icons-react'
import { Button, Pagination, SearchInput } from '@shared/ui'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { usePuede } from '@features/auth/services/authService'
import { useInsumos } from '../hooks/useInsumos'
import { useRegistroSolicitado } from '@shared/hooks/useRegistroSolicitado'
import { InsumosKpis } from '../components/InsumosKpis'
import { InsumosTable } from '../components/InsumosTable'
import { FiltrosInsumosPanel } from '../components/FiltrosInsumosPanel'
import { FormularioInsumo } from '../components/FormularioInsumo'
import { DetalleInsumo } from '../components/DetalleInsumo'
import { EliminarInsumoDialog, CambiarEstadoInsumoDialog } from '../components/InsumoDialogs'

export function InsumosPage() {
  const puedeModulo = usePuede('Insumos')
  const { notificaciones, mostrarNotificacion } = useNotificaciones()

  const {
    loading,
    kpis,
    filtered,
    paginated,
    pageSize,
    vista,
    setVista,
    seleccionado,
    setSeleccionado,
    search,
    setSearch,
    page,
    setPage,
    sortKey,
    sortDir,
    handleSort,
    filtrosActivos,
    setFiltrosActivos,
    filtrosActivosCount,
    limpiarFiltros,
    handleGuardar,
    handleEliminar,
    handleCambiarEstado,
    modalEliminar,
    setModalEliminar,
    modalEstado,
    setModalEstado,
    insumoAccion,
    setInsumoAccion,
  } = useInsumos({ mostrarNotificacion })

  const [showFiltros, setShowFiltros] = useState(false)

  // Desde una notificación (stock bajo, lote vencido…): abre el detalle de ese insumo
  useRegistroSolicitado({
    registros: filtered,
    abrir: (insumo) => {
      setSeleccionado(insumo)
      setVista('detalle')
    },
  })
  const hayFiltros = filtrosActivosCount > 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <NotificacionesContainer notificaciones={notificaciones} />

      <InsumosKpis kpis={kpis} />

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', px: 2.5, py: 2 }}>
          <Typography variant="h6" sx={{ mr: 'auto' }}>
            Registro de insumos
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.25 }}>
            <SearchInput
              placeholder="Buscar por nombre o ID…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            {puedeModulo('Crear') && (
              <Button
                size="toolbar"
                leftIcon={<IconPlus size={13} />}
                onClick={() => {
                  setSeleccionado(null)
                  setVista('crear')
                }}
              >
                Nuevo insumo
              </Button>
            )}
            <Button
              variant={showFiltros || hayFiltros ? 'primary' : 'secondary'}
              size="toolbar"
              leftIcon={<IconFilter size={13} />}
              onClick={() => setShowFiltros((v) => !v)}
            >
              Filtrar
              {hayFiltros && (
                <Box
                  component="span"
                  sx={{
                    ml: 0.75,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: 16,
                    width: 16,
                    borderRadius: '50%',
                    typography: 'overline',
                    bgcolor: (t) => alpha(t.palette.common.white, 0.3),
                    color: 'inherit',
                  }}
                >
                  {filtrosActivosCount}
                </Box>
              )}
            </Button>
          </Box>
        </Stack>

        <Divider />

        {showFiltros && (
          <FiltrosInsumosPanel
            filtrosActivos={filtrosActivos}
            onChange={(nuevo) => {
              setFiltrosActivos(nuevo)
              setPage(1)
            }}
            onLimpiar={limpiarFiltros}
          />
        )}

        {loading ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Typography variant="body1" sx={{ color: 'text.dim' }}>
              Cargando insumos…
            </Typography>
          </Box>
        ) : (
          <InsumosTable
            rows={paginated}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            onVer={(r) => {
              setSeleccionado(r)
              setVista('detalle')
            }}
            onEditar={puedeModulo('Editar') ? (r) => {
              setSeleccionado(r)
              setVista('editar')
            } : undefined}
            onCambiarEstado={puedeModulo('Cambiar estado') ? (r) => {
              setInsumoAccion(r)
              setModalEstado(true)
            } : undefined}
            onEliminar={puedeModulo('Eliminar') ? (r) => {
              setInsumoAccion(r)
              setModalEliminar(true)
            } : undefined}
          />
        )}

        <Box sx={{ px: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
          <Pagination page={page} total={filtered.length} pageSize={pageSize} onPageChange={setPage} />
        </Box>
      </Box>

      <FormularioInsumo
        open={vista === 'crear' || vista === 'editar'}
        modo={vista === 'editar' ? 'editar' : 'crear'}
        insumo={seleccionado}
        onGuardar={handleGuardar}
        onCancelar={() => setVista('lista')}
      />

      <DetalleInsumo
        open={vista === 'detalle'}
        insumo={seleccionado}
        onEditar={puedeModulo('Editar') ? () => setVista('editar') : undefined}
        onCerrar={() => setVista('lista')}
      />

      <EliminarInsumoDialog
        open={modalEliminar}
        insumo={insumoAccion}
        onClose={() => setModalEliminar(false)}
        onConfirmar={handleEliminar}
      />

      <CambiarEstadoInsumoDialog
        open={modalEstado}
        insumo={insumoAccion}
        onClose={() => setModalEstado(false)}
        onCambiar={handleCambiarEstado}
      />
    </Box>
  )
}

export default InsumosPage
