import { Box, IconButton, Stack, Typography } from '@mui/material'
import { IconEye, IconMail, IconMailOpened } from '@tabler/icons-react'
import { DataTable, StatusBadge } from '@shared/ui'
import { fechaHora, infoTipo, moduloDe, tiempoRelativo } from '../utils/notificacionesHelpers'

const accionSx = { color: 'text.secondary', '&:hover': { color: 'primary.main' } }

/* Historial en tabla: tipo, módulo, descripción, fecha en que se generó y acciones.
   Las no leídas se marcan con un punto. */
export function NotificacionesTable({ rows, sortKey, sortDir, onSort, onCambiarLectura, onVer }) {
  const columns = [
    {
      key: 'tipo',
      header: 'Tipo',
      accessor: (n) => (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <StatusBadge variant={infoTipo(n.tipo).variant} dot>
            {infoTipo(n.tipo).titulo}
          </StatusBadge>
        </Box>
      ),
    },
    {
      key: 'modulo',
      header: 'Módulo',
      accessor: (n) => <Typography variant="body1">{moduloDe(n).nombre}</Typography>,
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      accessor: (n) => (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
          <Box
            aria-label={n.leida ? undefined : 'No leída'}
            sx={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, bgcolor: n.leida ? 'transparent' : 'primary.main' }}
          />
          <Typography variant="body1">
            {n.descripcion}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'fecha',
      header: 'Fecha',
      sortable: true,
      accessor: (n) => (
        <Box sx={{ whiteSpace: 'nowrap' }}>
          <Typography variant="caption" component="div">
            {fechaHora(n.fecha)}
          </Typography>
          <Typography variant="caption" component="div" sx={{ color: 'text.disabled' }}>
            {tiempoRelativo(n.fecha)}
          </Typography>
        </Box>
      ),
    },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      accessor: (n) => (
        <Stack direction="row" spacing={0.25} sx={{ justifyContent: 'flex-end' }}>
          <IconButton
            size="small"
            sx={accionSx}
            title={n.leida ? 'Marcar como no leída' : 'Marcar como leída'}
            aria-label={n.leida ? 'Marcar como no leída' : 'Marcar como leída'}
            onClick={() => onCambiarLectura(n)}
          >
            {n.leida ? <IconMail size={18} /> : <IconMailOpened size={18} />}
          </IconButton>
          <IconButton size="small" sx={accionSx} title={`Ver en ${moduloDe(n).nombre}`} aria-label={`Ver en ${moduloDe(n).nombre}`} onClick={() => onVer(n)}>
            <IconEye size={18} />
          </IconButton>
        </Stack>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={rows}
      keyExtractor={(n) => n.id}
      emptyMessage="No hay notificaciones que coincidan"
      sortKey={sortKey}
      sortDir={sortDir}
      onSort={onSort}
    />
  )
}
