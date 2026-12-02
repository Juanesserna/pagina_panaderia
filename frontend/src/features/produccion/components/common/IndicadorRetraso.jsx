import { Box } from '@mui/material'
import { IconClockCheck, IconClockExclamation } from '@tabler/icons-react'
import { StatusBadge } from '@shared/ui'
import { estaATiempo, estaRetrasada, formatDuracion, minutosRetraso } from '@features/produccion/utils/produccionHelpers'

// Indicador independiente del estado: "Retrasada" o "A tiempo".
// conTiempo: agrega cuánto lleva de retraso (solo en el detalle de la orden).
export default function IndicadorRetraso({ orden, ahora, conTiempo = false }) {
  if (estaATiempo(orden, ahora)) {
    return (
      <StatusBadge variant="success">
        <IconClockCheck size={13} />
        <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
          A tiempo
        </Box>
      </StatusBadge>
    )
  }
  if (!estaRetrasada(orden, ahora)) return null

  return (
    <StatusBadge variant="info">
      <IconClockExclamation size={13} />
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        Retrasada{conTiempo && ` ${formatDuracion(minutosRetraso(orden, ahora))}`}
      </Box>
    </StatusBadge>
  )
}
