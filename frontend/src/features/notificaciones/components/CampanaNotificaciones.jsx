import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Box, Button as MuiButton, Divider, IconButton, Menu, MenuItem, Typography } from '@mui/material'
import { Bell, Check } from 'lucide-react'
import { ROUTES } from '@app/router/routes'
import { useBandejaNotificaciones } from '../hooks/useBandejaNotificaciones'
import { MAX_EN_CAMPANA } from '../constants/notificaciones.constants'
import { destinoDe } from '../utils/notificacionesHelpers'
import { NotificacionItem } from './NotificacionItem'

/* Campana del encabezado del panel: las más recientes y un enlace al historial completo.
   Al tocar una notificación se marca como leída y se abre su registro en el módulo. */
export function CampanaNotificaciones() {
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState(null)
  const { notificaciones, noLeidas, marcarLeida, marcarTodasLeidas, revisar } = useBandejaNotificaciones()
  const recientes = notificaciones.slice(0, MAX_EN_CAMPANA)

  const abrir = (e) => {
    setAnchor(e.currentTarget)
    revisar()
  }
  const cerrar = () => setAnchor(null)

  const irA = (ruta, state) => {
    cerrar()
    navigate(ruta, { state })
  }

  const abrirNotificacion = (n) => {
    marcarLeida(n.id)
    const { ruta, abrirId } = destinoDe(n)
    if (ruta) irA(ruta, { abrirId })
  }

  return (
    <>
      <IconButton
        onClick={abrir}
        size="small"
        aria-label={noLeidas > 0 ? `Notificaciones, ${noLeidas} sin leer` : 'Notificaciones'}
        sx={{ color: 'text.secondary', '&:hover': { bgcolor: 'accentDim', color: 'text.primary' } }}
      >
        <Badge badgeContent={noLeidas} color="error" max={99} invisible={noLeidas === 0}>
          <Bell size={16} />
        </Badge>
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={cerrar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 340, mt: 1, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' } } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2, py: 0.75 }}>
          <Typography variant="subtitle2">Notificaciones {noLeidas > 0 && `(${noLeidas})`}</Typography>
          {noLeidas > 0 && (
            <MuiButton size="small" startIcon={<Check size={11} />} onClick={marcarTodasLeidas} sx={{ textTransform: 'none', color: 'text.secondary' }}>
              Marcar todo
            </MuiButton>
          )}
        </Box>
        <Divider />

        {recientes.length === 0 && (
          <Typography variant="body2" sx={{ px: 2, py: 2.5, color: 'text.secondary', textAlign: 'center' }}>
            No tienes notificaciones.
          </Typography>
        )}

        {recientes.map((n) => (
          <MenuItem
            key={n.id}
            onClick={() => abrirNotificacion(n)}
            sx={{ whiteSpace: 'normal', bgcolor: n.leida ? 'transparent' : 'accentDim', py: 1 }}
          >
            <NotificacionItem notificacion={n} />
          </MenuItem>
        ))}

        <Divider />
        <MenuItem onClick={() => irA(ROUTES.NOTIFICACIONES)} sx={{ justifyContent: 'center' }}>
          <Typography variant="body2" sx={{ color: 'primary.main', fontWeight: 600 }}>
            Ver todas las notificaciones
          </Typography>
        </MenuItem>
      </Menu>
    </>
  )
}
