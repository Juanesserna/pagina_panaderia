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
  Typography,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Check, KeyRound, Layers3, ShieldCheck, Users } from 'lucide-react'
import PanelModulos from './PanelModulos'
import {
  GERENTE_ID,
  MODULOS,
  PRIVILEGIOS_POR_MODULO,
  esRolSistema,
} from '../services/rolesService'

function PrivilegiosPorModulo({ modulos }) {
  const [nombreSeleccionado, setNombreSeleccionado] = useState(modulos[0]?.nombre)
  const seleccionado = modulos.find(modulo => modulo.nombre === nombreSeleccionado) ?? modulos[0]

  if (!seleccionado) {
    return <Typography color="text.secondary" variant="body2" sx={{ py: 0.75 }}>Este rol no tiene privilegios asignados.</Typography>
  }

  const maxAsignados = Math.max(...modulos.map(modulo => modulo.asignados.length))
  return (
    <PanelModulos
      modulos={modulos.map(({ nombre, asignados, total }) => ({ nombre, cantidad: asignados.length, total }))}
      activo={seleccionado.nombre}
      onChange={setNombreSeleccionado}
      altoMinimo={34 + maxAsignados * 26}
    >
      <List key={seleccionado.nombre} dense disablePadding aria-label="Privilegios concedidos">
        {seleccionado.asignados.map(({ id, nombre }) => (
          <ListItem disableGutters disablePadding key={id} sx={{ gap: 0.75, minHeight: 26 }}>
            <Box component="span" sx={{ display: 'flex', color: 'success.main', flexShrink: 0 }}>
              <Check size={15} aria-hidden="true" />
            </Box>
            <Typography component="span" variant="body2" color="text.primary" fontWeight={500} sx={{ overflowWrap: 'anywhere' }}>{nombre}</Typography>
          </ListItem>
        ))}
      </List>
    </PanelModulos>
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
    ['Módulos asignados', modulos.length, Layers3],
    ['Privilegios asignados', modulos.reduce((total, modulo) => total + modulo.asignados.length, 0), KeyRound],
    ['Usuarios asignados', rol.usuariosAsignados ?? '—', Users],
  ]

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => {
        if (reason === 'escapeKeyDown') onClose()
      }}
      fullWidth
      maxWidth={false}
      aria-labelledby={titulo}
      slotProps={{ paper: { sx: { width: 'calc(100% - 32px)', maxWidth: 740, maxHeight: 'min(90dvh, calc(100dvh - 32px))', m: 1, borderRadius: 3 } } }}
    >
      <DialogTitle id={titulo} sx={{ px: 2, py: 0.75, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="span" sx={{ display: 'grid', placeItems: 'center', width: 34, height: 34, flexShrink: 0,
          borderRadius: 2, color: 'primary.main', bgcolor: theme => alpha(theme.palette.primary.main, 0.1) }}>
          <ShieldCheck size={19} aria-hidden="true" />
        </Box>
        <Box component="span" sx={{ display: 'grid', gap: 0.25 }}>
          <Typography component="span" variant="body1" fontWeight={700}>Detalles del rol</Typography>
          <Typography component="span" variant="caption" color="text.secondary">
            Consulta sus asignaciones y privilegios.
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent dividers sx={{ px: { xs: 1.25, sm: 2 }, py: 1.25 }}>
        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover', p: 1, mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 120px', minWidth: 0 }}>
              <Typography component="h2" variant="body1" fontWeight={700} color="text.primary" sx={{ fontSize: '1.125rem', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{rol.nombre}</Typography>
              <Typography variant="caption" color="text.secondary">ID #{rol.id}</Typography>
            </Box>
            <Chip label={rol.estado} size="small" variant="outlined"
              color={rol.estado === 'Activo' ? 'success' : 'default'} />
          </Box>
          {esRolSistema(rol) && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              {rol.id === GERENTE_ID
                ? 'Gerente debe permanecer activo y está protegido contra edición y eliminación.'
                : 'Rol predeterminado. Debe permanecer activo y está protegido contra eliminación.'}
            </Typography>
          )}
          <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 0.75, m: 0, mt: 0.75, pt: 0.75, borderTop: 1, borderColor: 'divider' }}>
            {resumen.map(([label, value, Icono]) => (
              <Box key={label} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, minWidth: 0 }}>
                <Box component="span" sx={{ display: { xs: 'none', sm: 'flex' }, color: 'text.secondary', mt: 0.25 }}>
                  <Icono size={15} aria-hidden="true" />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography component="dt" variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{label}</Typography>
                  <Typography component="dd" variant="body1" fontWeight={700} color="text.primary"
                    sx={{ m: 0, fontSize: '1.0625rem', lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Typography component="h2" fontSize={14} fontWeight={700} sx={{ mb: 0.75 }}>
          Privilegios por módulo
        </Typography>
        {open && <PrivilegiosPorModulo key={rol.id} modulos={modulos} />}
      </DialogContent>

      <DialogActions sx={{ px: 2, py: 0.75, flexShrink: 0 }}>
        <Button size="small" variant="contained" onClick={onClose}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  )
}
