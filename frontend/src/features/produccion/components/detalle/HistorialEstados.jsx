import { Box, Typography } from '@mui/material'
import { StatusBadge } from '@shared/ui'
import { estadoVariant } from '@features/produccion/constants/produccion.constants'
import { cap } from '@features/produccion/utils/produccionHelpers'

// Estados que ha recorrido la orden, del más antiguo al más reciente, con su fecha y hora.
export default function HistorialEstados({ historial }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', borderRadius: 1.5, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
      {historial.map((registro, idx) => (
        <Box
          key={idx}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 1.5,
            py: 1,
            bgcolor: 'background.alt',
            borderTop: idx > 0 ? '1px solid' : 'none',
            borderColor: 'divider',
          }}
        >
          <StatusBadge variant={estadoVariant[registro.estado]} dot>
            {cap(registro.estado)}
          </StatusBadge>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {registro.fechaEstado}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}
