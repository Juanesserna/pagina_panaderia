import { Box, Stack, Typography } from '@mui/material'
import { fechaHora, infoTipo, moduloDe, tiempoRelativo } from '../utils/notificacionesHelpers'

// Color del punto según la variante del tipo
const colorVariante = {
  info: 'info.main',
  success: 'success.main',
  warning: 'warning.main',
  danger: 'error.main',
  process: 'primary.main',
  accent: 'primary.main',
}

const colorDeTipo = (tipo) => colorVariante[infoTipo(tipo).variant] ?? 'primary.main'

/* Notificación en la campana: punto de color, "Tipo · Módulo", descripción y hace cuánto llegó. */
export function NotificacionItem({ notificacion }) {
  const modulo = moduloDe(notificacion).nombre
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start', minWidth: 0 }}>
      <Box aria-hidden sx={{ mt: 0.75, width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: colorDeTipo(notificacion.tipo) }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2">
          {infoTipo(notificacion.tipo).titulo}
          {modulo && ` · ${modulo}`}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', whiteSpace: 'normal' }}>
          {notificacion.descripcion}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.disabled' }} title={fechaHora(notificacion.fecha)}>
          {tiempoRelativo(notificacion.fecha)}
        </Typography>
      </Box>
    </Stack>
  )
}
