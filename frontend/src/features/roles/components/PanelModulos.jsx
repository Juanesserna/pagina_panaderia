import { useId } from 'react'
import { Box, List, ListItem, ListItemButton, TextField, Typography } from '@mui/material'
import { Check } from 'lucide-react'
import { getModuleIcon } from '@shared/utils/moduleIcons'
import { MODULOS } from '../services/rolesService'

const iconos = Object.fromEntries(MODULOS.map(nombre => [nombre, getModuleIcon(nombre)]))
const altoPanel = { sm: 'min(20rem, 46dvh)' }

export default function PanelModulos({
  modulos, activo, onChange, altoMinimo, disabled = false, editable = false, children,
}) {
  const idPanel = useId()
  const IconoActivo = iconos[activo]
  const etiqueta = editable ? 'Módulos' : 'Módulos asignados'

  return (
    <Box sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 3fr) minmax(0, 2fr)' },
      border: 1, borderColor: 'divider', borderRadius: 2,
    }}>
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 1, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          select fullWidth size="small" label={editable ? 'Módulo' : 'Módulo asignado'}
          value={activo} disabled={disabled} onChange={event => onChange(event.target.value)}
          slotProps={{ inputLabel: { shrink: true }, select: { native: true } }}
        >
          {modulos.map(({ nombre, cantidad, total }) => (
            <option key={nombre} value={nombre}>{nombre} ({cantidad}/{total})</option>
          ))}
        </TextField>
      </Box>

      <List aria-label={etiqueta} disablePadding sx={{
        display: { xs: 'none', sm: 'grid' },
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        alignContent: 'start', gap: 0.25, p: 0.5,
        minWidth: 0, maxHeight: altoPanel, overflowY: 'auto',
        borderRight: 1, borderColor: 'divider',
      }}>
        {modulos.map(({ nombre, cantidad, total }) => {
          const Icono = iconos[nombre]
          const seleccionado = nombre === activo
          return (
            <ListItem disablePadding key={nombre} sx={{ minWidth: 0 }}>
              <ListItemButton
                component="button" type="button" disabled={disabled}
                selected={seleccionado} aria-pressed={seleccionado} aria-controls={idPanel}
                onClick={() => onChange(nombre)}
                sx={{ width: '100%', alignSelf: 'stretch', minWidth: 0, minHeight: 34,
                  px: 0.75, py: 0.5, gap: 0.5, borderRadius: 1.25 }}
              >
                <Box component="span" sx={{ display: 'flex', flexShrink: 0,
                  color: seleccionado ? 'primary.main' : 'text.secondary' }}>
                  <Icono size={16} aria-hidden="true" />
                </Box>
                <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap',
                  columnGap: 0.75, rowGap: 0.125, minWidth: 0, textAlign: 'left' }}>
                  <Typography component="span" variant="body2" fontWeight={seleccionado ? 700 : 600}
                    color={disabled ? 'text.disabled' : 'text.primary'} sx={{ overflowWrap: 'anywhere', lineHeight: 1.3 }}>
                    {nombre}
                  </Typography>
                  <Typography component="span" variant="caption" color={disabled ? 'text.disabled' : 'text.secondary'}
                    sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
                    {cantidad}/{total}
                  </Typography>
                </Box>
                {editable && cantidad > 0 && (
                  <Box component="span" sx={{ display: 'flex', flexShrink: 0, color: 'primary.main' }}>
                    <Check size={13} aria-hidden="true" />
                  </Box>
                )}
              </ListItemButton>
            </ListItem>
          )
        })}
      </List>

      <Box id={idPanel} component="section" aria-labelledby={idPanel + '-titulo'}
        sx={{ px: 1.25, py: 0.75, minWidth: 0, minHeight: { xs: `min(${altoMinimo}px, 36dvh)`, sm: `min(${altoMinimo}px, 20rem, 46dvh)` }, maxHeight: altoPanel,
          overflowY: { sm: 'auto' } }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, color: 'primary.main', mb: 0.25 }}>
          <IconoActivo size={18} aria-hidden="true" />
          <Typography id={idPanel + '-titulo'} component="h4" variant="body2" color="text.primary"
            fontWeight={700} aria-live="polite">
            {activo}
          </Typography>
        </Box>
        {children}
      </Box>
    </Box>
  )
}
