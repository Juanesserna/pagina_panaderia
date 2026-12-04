import { useId, useState } from 'react'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemButton,
  TextField,
  Typography,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Check, ShieldCheck } from 'lucide-react'
import { getModuleIcon } from '@shared/utils/moduleIcons'
import {
  GERENTE_ID,
  MODULOS,
  PRIVILEGIOS_POR_MODULO,
  esRolSistema,
} from '../services/rolesService'

const ICONOS_MODULOS = Object.fromEntries(
  MODULOS.map(nombre => [nombre, getModuleIcon(nombre)])
)

function PrivilegiosPorModulo({ modulos }) {
  const tituloPanel = useId()
  const [nombreSeleccionado, setNombreSeleccionado] = useState(modulos[0]?.nombre)
  const seleccionado = modulos.find(modulo => modulo.nombre === nombreSeleccionado) ?? modulos[0]

  if (!seleccionado) {
    return (
      <Typography color="text.secondary" fontSize={13} sx={{ py: 2 }}>
        Este rol no tiene privilegios asignados.
      </Typography>
    )
  }

  const IconoSeleccionado = ICONOS_MODULOS[seleccionado.nombre]

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 5fr) minmax(0, 7fr)' },
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        overflow: 'hidden',
      }}
    >
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 1.25, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Módulo asignado"
          value={seleccionado.nombre}
          onChange={event => setNombreSeleccionado(event.target.value)}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          {modulos.map(({ nombre, asignados, total }) => (
            <option key={nombre} value={nombre}>
              {nombre} ({asignados.length}/{total})
            </option>
          ))}
        </TextField>
      </Box>

      <Box
        sx={{
          display: { xs: 'none', sm: 'block' },
          borderRight: 1,
          borderColor: 'divider',
          maxHeight: 'min(19rem, 45dvh)',
          overflowY: 'auto',
          scrollbarGutter: 'stable',
        }}
      >
        <List aria-label="Módulos asignados" disablePadding sx={{ p: 0.5 }}>
          {modulos.map(({ nombre, asignados, total }) => {
            const Icono = ICONOS_MODULOS[nombre]
            const seleccionadoActual = nombre === seleccionado.nombre
            return (
              <ListItem disablePadding key={nombre}>
                <ListItemButton
                  component="button"
                  type="button"
                  selected={seleccionadoActual}
                  aria-pressed={seleccionadoActual}
                  onClick={() => setNombreSeleccionado(nombre)}
                  sx={{ px: 1, py: 0.75, minHeight: 36, gap: 1, borderRadius: 1.25, width: '100%' }}
                >
                  <Box component="span" sx={{ display: 'flex', color: seleccionadoActual ? 'primary.main' : 'text.secondary' }}>
                    <Icono size={17} aria-hidden="true" />
                  </Box>
                  <Typography component="span" fontSize={13} fontWeight={seleccionadoActual ? 700 : 500}
                    sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    {nombre}
                  </Typography>
                  <Typography component="span" variant="caption" color="text.secondary"
                    aria-label={asignados.length + ' de ' + total + ' privilegios asignados'}>
                    {asignados.length}/{total}
                  </Typography>
                </ListItemButton>
              </ListItem>
            )
          })}
        </List>
      </Box>

      <Box
        component="section"
        aria-labelledby={tituloPanel}
        sx={{
          px: 1.5,
          py: 1.25,
          minHeight: { sm: 'min(14rem, 45dvh)' },
          maxHeight: { sm: 'min(19rem, 45dvh)' },
          overflowY: { sm: 'auto' },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'primary.main' }}>
          <IconoSeleccionado size={19} aria-hidden="true" />
          <Typography id={tituloPanel} component="h3" color="text.primary" fontSize={14} fontWeight={700} aria-live="polite">
            {seleccionado.nombre}
          </Typography>
        </Box>
        <List key={seleccionado.nombre} dense disablePadding aria-label="Privilegios concedidos" sx={{ mt: 0.5 }}>
          {seleccionado.asignados.map(({ id, nombre }) => (
            <ListItem disableGutters key={id} sx={{ gap: 0.75, minHeight: 29 }}>
              <Box component="span" sx={{ color: 'success.main', display: 'flex', flexShrink: 0 }}>
                <Check size={16} aria-hidden="true" />
              </Box>
              <Typography component="span" fontSize={13}>{nombre}</Typography>
            </ListItem>
          ))}
        </List>
      </Box>
    </Box>
  )
}

export default function RoleDetailDialog({ open, rol, onClose }) {
  const titulo = useId()
  if (!rol) return null

  const modulos = MODULOS.map(nombre => {
    const disponibles = PRIVILEGIOS_POR_MODULO[nombre]
    return {
      nombre,
      total: disponibles.length,
      asignados: disponibles.filter(({ id }) => rol.privilegios?.[nombre]?.includes(id)),
    }
  }).filter(({ asignados }) => asignados.length > 0)

  const resumen = [
    ['Módulos asignados', modulos.length],
    ['Privilegios asignados', modulos.reduce((total, modulo) => total + modulo.asignados.length, 0)],
    ['Usuarios asignados', rol.usuariosAsignados ?? '—'],
  ]

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => {
        if (reason === 'escapeKeyDown') onClose()
      }}
      fullWidth
      maxWidth="md"
      aria-labelledby={titulo}
      slotProps={{ paper: { sx: { maxWidth: 760, maxHeight: '90dvh', m: 1.25, borderRadius: 3 } } }}
    >
      <DialogTitle id={titulo} sx={{ px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="span" sx={{
          width: 36, height: 36, flexShrink: 0, display: 'grid', placeItems: 'center',
          borderRadius: 2, color: 'primary.main',
          bgcolor: theme => alpha(theme.palette.primary.main, 0.1),
        }}>
          <ShieldCheck size={21} aria-hidden="true" />
        </Box>
        <Box component="span" sx={{ display: 'grid', gap: 0.25, minWidth: 0 }}>
          <Typography component="span" fontSize={17} fontWeight={700}>Detalles del rol</Typography>
          <Typography component="span" variant="caption" color="text.secondary">
            Consulta sus asignaciones y privilegios.
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 1.25, sm: 2 }, py: 1.25 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
          <Typography component="h2" fontSize={16} fontWeight={700} sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
            {rol.nombre}
          </Typography>
          <Typography variant="caption" color="text.secondary">ID #{rol.id}</Typography>
          <Chip label={rol.estado} size="small" variant="outlined"
            color={rol.estado === 'Activo' ? 'success' : 'default'} sx={{ ml: 'auto' }} />
        </Box>
        {esRolSistema(rol) && (
          <Typography variant="caption" color="text.secondary">
            {rol.id === GERENTE_ID
              ? 'Gerente debe permanecer activo y está protegido contra edición y eliminación.'
              : 'Rol predeterminado. Debe permanecer activo y está protegido contra eliminación.'}
          </Typography>
        )}

        <Box component="dl" sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 0.75, m: 0, my: 1.25, p: 1, borderRadius: 1.5, bgcolor: 'action.hover',
        }}>
          {resumen.map(([label, value]) => (
            <Box key={label}>
              <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
              <Typography component="dd" fontSize={16} fontWeight={700} sx={{ m: 0 }}>{value}</Typography>
            </Box>
          ))}
        </Box>

        <Typography component="h2" fontSize={14} fontWeight={700} sx={{ mb: 0.75 }}>
          Privilegios por módulo
        </Typography>
        {open && <PrivilegiosPorModulo key={rol.id} modulos={modulos} />}
      </DialogContent>

      <DialogActions sx={{ px: 2, py: 0.75 }}>
        <Button size="small" variant="contained" onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  )
}
