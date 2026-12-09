import { Box, IconButton, Stack, Typography } from '@mui/material'
import { IconReceipt, IconToggleRight } from '@tabler/icons-react'
import { Button, StatusBadge } from '@shared/ui'
import { canalOptions, estadoVariant } from '../constants/ventas.constants'
import { cap, obtenerNombreCliente, puedeVerComprobante } from '../utils/ventasHelpers'
import { formatearMoneda } from '@shared/utils/moneda'

// Definición de columnas del DataTable de ventas.
export function getVentasColumns({ onCambiarEstado, onPagos, onVerComprobante }) {
  return [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      accessor: (r) => <Typography variant="subtitle2">{r.id}</Typography>,
    },
    {
      key: 'cliente',
      header: 'Cliente',
      accessor: (r) => (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Typography variant="body2" component="span" sx={{ color: 'text.primary' }}>
            <b>{obtenerNombreCliente(r)}</b>
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {r.nit ? `NIT: ${r.nit}` : 'Sin identificación'}
          </Typography>
        </Box>
      ),
    },
    {
      key: 'metodo',
      header: 'Método',
      accessor: (r) => <Typography variant="body2">{r.metodo ? cap(r.metodo) : '—'}</Typography>,
    },
    {
      key: 'canal',
      header: 'Canal',
      accessor: (r) => (
        <Typography variant="body2">
          {r.canal ? canalOptions.find((o) => o.value === r.canal)?.label ?? cap(r.canal) : '—'}
        </Typography>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortable: true,
      accessor: (r) => <Typography variant="subtitle2">{formatearMoneda(r.total)}</Typography>,
    },
    {
      key: 'estado',
      header: 'Estado',
      accessor: (r) => {
        const bloqueado = r.estado === 'anulado'
        return (
          <Stack sx={{ alignItems: 'center' }} direction="row" spacing={0.75}>
            <StatusBadge variant={estadoVariant[r.estado]} dot>
              {cap(r.estado)}
            </StatusBadge>
            {onCambiarEstado && (
              <IconButton
                size="small"
                disabled={bloqueado}
                title={bloqueado ? 'Una venta anulada no se puede modificar' : 'Cambiar estado'}
                onClick={(e) => {
                  e.stopPropagation()
                  onCambiarEstado(r)
                }}
                sx={{ color: bloqueado ? 'text.dim' : 'text.secondary' }}
              >
                <IconToggleRight size={16} />
              </IconButton>
            )}
          </Stack>
        )
      },
    },
    {
      key: 'fecha',
      header: 'Fecha',
      accessor: (r) => (
        <Typography variant="caption">
          {r.fecha} {r.hora}
        </Typography>
      ),
    },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      accessor: (r) => (
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'flex-end', width: '100%' }}>
          {onPagos && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<IconReceipt size={12} />}
              onClick={(e) => {
                e.stopPropagation()
                onPagos(r)
              }}
            >
              Captura
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={!puedeVerComprobante(r)}
            onClick={(e) => {
              e.stopPropagation()
              onVerComprobante(r)
            }}
          >
            Ver comprobante
          </Button>
        </Stack>
      ),
    },
  ]
}
