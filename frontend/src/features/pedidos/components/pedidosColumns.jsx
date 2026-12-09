import { Box, IconButton, Stack, Typography } from '@mui/material'
import { IconReceipt, IconToggleRight, IconToolsKitchen2 } from '@tabler/icons-react'
import { Button, StatusBadge } from '@shared/ui'
import { formatearMoneda } from '@shared/utils/moneda'
import { estadoVariant } from '../constants/pedidos.constants'
import { cap, estaCerrado, obtenerNombreCliente, textoEntrega } from '../utils/pedidosHelpers'

export function getPedidosColumns({ ordenDePedido, onCambiarEstado, onPagos, onVerDetalle, onGenerarOrden }) {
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
        <Stack spacing={0.25}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {obtenerNombreCliente(r)}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            NIT: {r.nit || '—'}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'metodo',
      header: 'Método',
      accessor: (r) => <Typography variant="body2">{r.metodo ? cap(r.metodo) : '—'}</Typography>,
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortable: true,
      accessor: (r) => <Typography variant="subtitle2">{formatearMoneda(r.total ?? 0)}</Typography>,
    },
    {
      key: 'estado',
      header: 'Estado',
      accessor: (r) => {
        // Tarea 4: Bloqueo estricto si está Anulado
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
                title={bloqueado ? 'Un pedido anulado no se puede modificar' : 'Cambiar estado'}
                onClick={(e) => {
                  e.stopPropagation()
                  onCambiarEstado(r)
                }}
                sx={{ color: bloqueado ? 'text.disabled' : 'text.secondary' }}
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
      header: 'Fecha solicitud',
      accessor: (r) => (
        <Typography variant="caption">
          {r.fecha} {r.hora}
        </Typography>
      ),
    },
    {
      key: 'entrega',
      header: 'Fecha entrega',
      accessor: (r) => <Typography variant="caption">{textoEntrega(r) ?? '—'}</Typography>,
    },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      accessor: (r) => {
        const orden = ordenDePedido(r.id)
        const cerrado = estaCerrado(r)
        return (
          <Stack direction="row" spacing={0.5} sx={{ width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
            <Box component="span" title={orden ? `Ver orden de producción ${orden.id}` : cerrado ? `El pedido está ${r.estado}` : 'Generar orden de producción'}>
              <IconButton
                size="small"
                aria-label={orden ? `Orden ${orden.id}` : 'Generar orden'}
                disabled={cerrado && !orden}
                onClick={(e) => {
                  e.stopPropagation()
                  onGenerarOrden(r)
                }}
                sx={{ color: orden ? 'primary.main' : 'text.secondary' }}
              >
                <IconToolsKitchen2 size={16} />
              </IconButton>
            </Box>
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
                Abonos
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onVerDetalle(r)
              }}
            >
              Ver comprobante
            </Button>
          </Stack>
        )
      },
    },
  ]
}
