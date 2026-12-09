import { Box, Stack, Typography, IconButton } from '@mui/material'
import { IconEye, IconPencil, IconTrash, IconToggleRight } from '@tabler/icons-react'
import { DataTable, Pagination, StatusBadge } from '@shared/ui'
import { PAGE_SIZE, estadoVariant } from '@features/produccion/constants/produccion.constants'
import { cap, documentoGenerador, esEstadoFinal, motivoNoEliminable, nombreOrigen, textoFechaFabricacion } from '@features/produccion/utils/produccionHelpers'
import IndicadorRetraso from '@features/produccion/components/common/IndicadorRetraso'

// Sin el permiso, el botón de la acción no se muestra (el handler llega undefined)
export default function OrdenesTable({ ordenes, ahora, page, total, onPageChange, sortKey, sortDir, onSort, onVerDetalle, onEditar, onEliminar, onCancelar }) {
  const columns = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      accessor: (r) => (
        <Stack spacing={0.25}>
          <Typography variant="subtitle2">{r.id}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {nombreOrigen(r)}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'documento',
      header: 'NIT/Cédula',
      accessor: (r) => <Typography variant="body2">{documentoGenerador(r)}</Typography>,
    },
    {
      key: 'fechaSolicitud',
      header: 'Fecha solicitud',
      accessor: (r) => <Typography variant="caption">{r.fechaSolicitud}</Typography>,
    },
    {
      key: 'fechaPrevista',
      header: 'Fecha prevista',
      accessor: (r) => <Typography variant="caption">{r.fechaPrevista}</Typography>,
    },
    {
      key: 'fechaFabricacion',
      header: 'Fecha fabricación',
      accessor: (r) => <Typography variant="caption">{textoFechaFabricacion(r)}</Typography>,
    },
    {
      key: 'estado',
      header: 'Estado',
      accessor: (r) => {
        const motivoBloqueo = esEstadoFinal(r.estado) ? 'Estado final, no editable' : null
        return (
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
              <StatusBadge variant={estadoVariant[r.estado]} dot>
                {cap(r.estado)}
              </StatusBadge>
              <IndicadorRetraso orden={r} ahora={ahora} />
            </Stack>
            {onCancelar && (
              <Box component="span" title={motivoBloqueo ?? 'Cambiar estado (cancelar orden)'}>
                <IconButton
                  size="small"
                  aria-label="Cambiar estado"
                  disabled={Boolean(motivoBloqueo)}
                  onClick={(e) => {
                    e.stopPropagation()
                    onCancelar(r)
                  }}
                  sx={{ color: 'text.secondary' }}
                >
                  <IconToggleRight size={16} />
                </IconButton>
              </Box>
            )}
          </Stack>
        )
      },
    },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      accessor: (r) => {
        const bloqueado = esEstadoFinal(r.estado)
        const motivoBloqueo = motivoNoEliminable(r)
        return (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
            <IconButton
              size="small"
              title="Ver detalle"
              onClick={(e) => {
                e.stopPropagation()
                onVerDetalle(r)
              }}
              sx={{ color: 'text.secondary' }}
            >
              <IconEye size={15} />
            </IconButton>
            {onEditar && (
              <IconButton
                size="small"
                disabled={bloqueado}
                title={bloqueado ? 'Esta orden ya no se puede editar' : 'Editar orden'}
                onClick={(e) => {
                  e.stopPropagation()
                  onEditar(r)
                }}
                sx={{ color: 'text.secondary' }}
              >
                <IconPencil size={15} />
              </IconButton>
            )}
            {/* El title va en el span: un IconButton deshabilitado no muestra su tooltip */}
            {onEliminar && (
              <Box component="span" title={motivoBloqueo ?? 'Eliminar orden'}>
                <IconButton
                  size="small"
                  aria-label="Eliminar orden"
                  disabled={Boolean(motivoBloqueo)}
                  onClick={(e) => {
                    e.stopPropagation()
                    onEliminar(r.id)
                  }}
                  sx={{ color: 'error.main' }}
                >
                  <IconTrash size={15} />
                </IconButton>
              </Box>
            )}
          </Stack>
        )
      },
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={ordenes}
        keyExtractor={(r) => r.id}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={onSort}
        emptyMessage="Sin órdenes encontradas"
      />
      <Box sx={{ px: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
        <Pagination page={page} total={total} pageSize={PAGE_SIZE} onPageChange={onPageChange} />
      </Box>
    </>
  )
}
