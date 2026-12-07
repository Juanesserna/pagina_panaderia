import { useId, useState } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  List,
  ListItem,
  ListItemButton,
  TextField,
  Button,
  Stack,
} from '@mui/material'

import {
  ShieldCheck,
  UserRound,
  BriefcaseBusiness,
  Check,
} from 'lucide-react'

import UserAvatar from '@shared/components/UserAvatar'
import { getModuleIcon } from '@shared/utils/moduleIcons'
import StatusChip from './StatusChip'
import UsuariosAlert from './UsuariosAlert'

import { esRolCompatible, getModulosVisibles } from '../services/usuariosService'
import { getRolPorId, MODULOS, PRIVILEGIOS_POR_MODULO } from '../../roles/services/rolesService'

const escritorioConAltura = '@media (min-width: 900px) and (min-height: 560px)'

function Dato({ label, value }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        sx={{
          fontSize: 11,
          fontWeight: 600,
          color: 'text.secondary',
          lineHeight: 1.25,
        }}
      >
        {label}
      </Typography>

      <Typography
        component="div"
        sx={{
          fontSize: 13,
          fontWeight: 600,
          overflowWrap: 'anywhere',
          lineHeight: 1.4,
        }}
      >
        {value == null || value === ''
          ? 'No registrado'
          : value}
      </Typography>
    </Box>
  )
}

function Seccion({ icon: Icon, titulo, children }) {
  return (
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        p: 1,
        minWidth: 0,
      }}
    >
      <Stack
        direction="row"
        spacing={0.8}
        sx={{
          alignItems: 'center',
          flexWrap: 'wrap',
          mb: 0.5,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            color: 'text.secondary',
          }}
        >
          <Icon size={17} />
        </Box>

        <Typography
          sx={{
            fontSize: 13,
            fontWeight: 700,
            flex: 1,
          }}
        >
          {titulo}
        </Typography>

      </Stack>

      {children}
    </Box>
  )
}

// Información del perfil vinculado a la cuenta.
function PerfilCard({ perfil, tipo }) {
  const esCliente = tipo === 'Cliente'

  return (
    <Seccion
      icon={esCliente ? UserRound : BriefcaseBusiness}
      titulo={`Perfil de ${tipo.toLowerCase()}`}
    >
      <Stack spacing={0.5}>
        <Dato
          label={perfil.tipoDocumento || 'Documento'}
          value={perfil.documento}
        />

        {!esCliente && (
          <>
            <Dato
              label="Teléfono"
              value={perfil.telefono}
            />

          </>
        )}
      </Stack>
    </Seccion>
  )
}

const ICONOS_MODULOS = Object.fromEntries(
  MODULOS.map(nombre => [nombre, getModuleIcon(nombre)])
)

function PrivilegiosPorModulo({ modulos }) {
  const tituloPanel = useId()
  const [nombreSeleccionado, setNombreSeleccionado] = useState(modulos[0]?.nombre)
  const seleccionado = modulos.find(modulo => modulo.nombre === nombreSeleccionado) ?? modulos[0]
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
        minHeight: 0,
        [escritorioConAltura]: {
          flex: '0 1 auto',
          minHeight: '6rem',
          gridTemplateRows: 'minmax(0, 1fr)',
        },
      }}
    >
      <Box sx={{ display: { xs: 'block', sm: 'none' }, p: 1.25, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Módulo heredado"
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
          minHeight: 0,
          [escritorioConAltura]: { maxHeight: 'none' },
        }}
      >
        <List aria-label="Módulos heredados" disablePadding sx={{ p: 0.5 }}>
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
          minHeight: { sm: 'min(12rem, 40dvh)' },
          maxHeight: { sm: 'min(19rem, 45dvh)' },
          overflowY: { sm: 'auto' },
          [escritorioConAltura]: { minHeight: 0, maxHeight: 'none' },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'primary.main' }}>
          <IconoSeleccionado size={19} aria-hidden="true" />
          <Typography id={tituloPanel} component="h3" color="text.primary" fontSize={14} fontWeight={700} aria-live="polite">
            {seleccionado.nombre}
          </Typography>
        </Box>
        <List key={seleccionado.nombre} dense disablePadding aria-label="Privilegios heredados" sx={{ mt: 0.5 }}>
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

function ModulosDisponibles({ usuario }) {
  const modulos = getModulosVisibles(usuario).map(({ nombre, acciones }) => {
    const catalogo = PRIVILEGIOS_POR_MODULO[nombre] ?? []
    return {
      nombre,
      total: catalogo.length,
      asignados: acciones.map(id => ({
        id,
        nombre: catalogo.find(accion => accion.id === id)?.nombre ?? id,
      })),
    }
  })
  const total = modulos.reduce((suma, modulo) => suma + modulo.asignados.length, 0)
  let mensaje = 'El rol no tiene privilegios asignados.'
  if (usuario.estadoRol == null) mensaje = 'El rol asignado no existe.'
  else if (usuario.estadoRol !== 'Activo') mensaje = 'El rol asignado está inactivo.'
  else if (usuario.errorPerfil || usuario.bloqueoPerfil) mensaje = 'La asociación del perfil no permite habilitar accesos.'
  else if (!esRolCompatible(usuario.id_rol, usuario.tipoPerfil)) mensaje = 'El rol asignado no es compatible con el perfil.'
  else if (usuario.estado !== 'Activo') mensaje = 'La cuenta está inactiva y no tiene accesos habilitados.'

  return (
    <Box component="section" sx={{
      [escritorioConAltura]: { display: 'flex', flexDirection: 'column', minHeight: 0 },
    }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 0.75, mb: 0.75, flexShrink: 0 }}>
        <Typography component="h3" variant="body2" fontWeight={700}>
          Privilegios heredados
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {modulos.length} módulos · {total} privilegios
        </Typography>
      </Box>
      {modulos.length ? (
        <PrivilegiosPorModulo modulos={modulos} />
      ) : (
        <UsuariosAlert severity="info">{mensaje}</UsuariosAlert>
      )}
    </Box>
  )
}

export default function UsuarioDetailDialog({
  open,
  usuario,
  onClose,
}) {
  const titulo = useId()
  if (!usuario) return null
  const rolVigente = getRolPorId(usuario.id_rol)

  const nombre =
    usuario.nombre?.trim() ||
    usuario.email ||
    `Usuario #${usuario.id}`

  const tieneCliente = Boolean(usuario.cliente)
  const tieneEmpleado = Boolean(usuario.empleado)

  const perfilInvalido = tieneCliente === tieneEmpleado

  return (
    <Dialog
      open={open}
      onClose={() => {}}
      fullWidth
      maxWidth="md"
      aria-labelledby={titulo}
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            maxWidth: 760,
            m: { xs: 1, sm: 2 },
            maxHeight: 'calc(100dvh - 32px)',
          },
        },
      }}
    >
      <DialogTitle id={titulo} sx={{ px: 2, py: 0.75, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box component="span" sx={{
          width: 36, height: 36, flexShrink: 0, display: 'grid', placeItems: 'center',
          borderRadius: 2, color: 'primary.main', bgcolor: 'action.hover',
        }}>
          <UserRound size={20} aria-hidden="true" />
        </Box>
        <Box component="span" sx={{ display: 'grid', gap: 0.25, minWidth: 0 }}>
          <Typography component="span" variant="body1" fontWeight={700}>Detalles del usuario</Typography>
          <Typography component="span" variant="caption" color="text.secondary">
            Información de la cuenta y accesos asignados.
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          px: { xs: 1.25, sm: 2 },
          py: 1,
          minHeight: 0,
          [escritorioConAltura]: { display: 'flex', flexDirection: 'column' },
        }}
      >
        <Stack
          spacing={1}
          useFlexGap
          sx={{
            [escritorioConAltura]: {
              flex: '1 1 auto',
              minHeight: 0,
            },
          }}
        >
          {/* Identificación de la cuenta */}
          <Stack
            direction="row"
            spacing={1.3}
            sx={{ alignItems: 'center', flexShrink: 0 }}
          >
            <UserAvatar name={nombre} size={40} />

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                sx={{
                  fontSize: 15,
                  fontWeight: 700,
                  overflowWrap: 'anywhere',
                }}
              >
                {nombre}
              </Typography>

              <Typography
                sx={{
                  fontSize: 12,
                  color: 'text.secondary',
                }}
              >
                Cuenta #{usuario.id}
                {usuario.tipoPerfil
                  ? ` · ${usuario.tipoPerfil}`
                  : ''}
              </Typography>
            </Box>

            <StatusChip estado={usuario.estado} />
          </Stack>

          {(usuario.errorPerfil || usuario.bloqueoPerfil || perfilInvalido) && (
            <UsuariosAlert severity="warning" sx={{ flexShrink: 0 }}>
              {usuario.errorPerfil || usuario.bloqueoPerfil || 'La cuenta no tiene un perfil asociado válido.'}
            </UsuariosAlert>
          )}

          {/* Cuenta y perfil distribuidos horizontalmente */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
              },
              gap: 1,
              flexShrink: 0,
            }}
          >
            <Seccion
              icon={ShieldCheck}
              titulo="Información de la cuenta"
            >
              <Stack spacing={0.5}>
                <Dato
                  label="Correo electrónico"
                  value={usuario.email}
                />

                <Dato
                  label="Rol asignado"
                  value={rolVigente?.nombre ?? 'Sin rol'}
                />

                <Dato
                  label="Estado del rol"
                  value={
                    rolVigente
                      ? <StatusChip estado={rolVigente.estado} />
                      : 'No disponible'
                  }
                />
              </Stack>
            </Seccion>

            {tieneCliente && (
              <PerfilCard
                perfil={usuario.cliente}
                tipo="Cliente"
              />
            )}

            {tieneEmpleado && (
              <PerfilCard
                perfil={usuario.empleado}
                tipo="Empleado"
              />
            )}
          </Box>

          {open && <ModulosDisponibles key={usuario.id} usuario={{ ...usuario, estadoRol: rolVigente?.estado }} />}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 2, py: 0.75, flexShrink: 0 }}>
        <Button
          onClick={onClose}
          variant="contained"
          size="small"
        >
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  )
}
