import { useState } from 'react'
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, Stack, TextField, Tooltip,
  Typography,
} from '@mui/material'
import { Check, Copy, MailCheck, MailWarning } from 'lucide-react'
import UsuariosAlert from './UsuariosAlert'

// Enlace de invitación recién generado. Solo se ve aquí: si se cierra, hay que generar otro
// (el anterior deja de servir). invitacion: { usuario, enlace, correoEnviado, nueva }
export default function InvitacionDialog({ invitacion, onClose }) {
  const [copiado, setCopiado] = useState(false)
  if (!invitacion) return null
  const { usuario, enlace, correoEnviado, nueva } = invitacion
  const nombre = usuario?.nombre || usuario?.email

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  function cerrar() {
    setCopiado(false)
    onClose()
  }

  const IconoCorreo = correoEnviado ? MailCheck : MailWarning

  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="sm" aria-labelledby="invitacion-title"
      slotProps={{ paper: { sx: { borderRadius: 3, m: { xs: 1, sm: 2 } } } }}>
      <DialogTitle id="invitacion-title" sx={{ px: { xs: 1.5, sm: 2 }, py: 1 }}>
        <Typography component="span" variant="body1">
          {nueva ? 'Cuenta creada' : 'Invitación generada'}
        </Typography>
        <Typography component="div" variant="caption" color="text.secondary">
          {nombre} · {usuario?.email}
        </Typography>
      </DialogTitle>
      <Divider />

      <DialogContent sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5 }}>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ color: correoEnviado ? 'success.main' : 'warning.main', display: 'flex' }}>
              <IconoCorreo size={20} aria-hidden="true" />
            </Box>
            <Typography variant="body2">
              {correoEnviado
                ? `Le enviamos la invitación a ${usuario?.email}.`
                : 'No se pudo enviar el correo. Copia el enlace y compártelo con la persona.'}
            </Typography>
          </Stack>

          <Box>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
              Enlace de activación
            </Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <TextField
                value={enlace}
                size="small"
                fullWidth
                slotProps={{ htmlInput: { readOnly: true, 'aria-label': 'Enlace de activación' } }}
                onFocus={(e) => e.target.select()}
              />
              <Tooltip title={copiado ? 'Copiado' : 'Copiar enlace'}>
                <IconButton onClick={copiar} aria-label="Copiar enlace" color={copiado ? 'success' : 'default'}>
                  {copiado ? <Check size={18} /> : <Copy size={18} />}
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>

          <UsuariosAlert severity="info">
            Con este enlace la persona crea su contraseña y su cuenta queda activa. Vence en 48 horas y sirve una sola vez.
            Si lo pierdes, genera otro con el botón de invitación en la lista.
          </UsuariosAlert>
        </Stack>
      </DialogContent>
      <Divider />

      <DialogActions sx={{ px: { xs: 1.5, sm: 2 }, py: 0.75 }}>
        <Button variant="contained" onClick={cerrar}>Listo</Button>
      </DialogActions>
    </Dialog>
  )
}
