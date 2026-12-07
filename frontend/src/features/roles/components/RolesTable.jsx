import { useRef, useState } from 'react'
import {
  Box,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'

import { Eye, Pencil, Trash2, SearchX } from 'lucide-react'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import EstadoSwitch from '@shared/ui/EstadoSwitch'

import {
  GERENTE_ID,
  esRolSistema,
  motivoBloqueoDesactivar,
  motivoBloqueoEliminar,
} from '../services/rolesService'

const columnas = [
  { nombre: 'ID', align: 'left', width: 64 },
  { nombre: 'Rol', align: 'left' },
  { nombre: 'Usuarios', align: 'center' },
  { nombre: 'Estado', align: 'left' },
  { nombre: 'Acciones', align: 'right' },
]

const headCellSx = {
  py: 1,
  px: { xs: 1.25, sm: 1.5 },
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.5,
  textTransform: 'uppercase',
  color: 'text.secondary',
  bgcolor: 'action.hover',
  whiteSpace: 'nowrap',
}

const cellSx = {
  py: 0.5,
  px: { xs: 1.25, sm: 1.5 },
  fontSize: 13,
}

// Botón de acción con descripción y soporte para estados bloqueados.
function Accion({
  titulo,
  icono: Icono,
  onClick,
  disabled = false,
  color = 'text.secondary',
}) {
  return (
    <Tooltip title={titulo}>
      <span>
        <IconButton
          size="small"
          aria-label={titulo}
          disabled={disabled}
          onClick={onClick}
          sx={{ color, width: 32, height: 32 }}
        >
          <Icono size={17} />
        </IconButton>
      </span>
    </Tooltip>
  )
}

function bloqueoCambioEstado(rol) {
  if (rol.estado === 'Inactivo' && !esRolSistema(rol)) return ''
  return motivoBloqueoDesactivar(rol)
}

export default function RolesTable({
  roles = [],
  loading = false,
  search = '',
  submitting = false,
  onToggleEstado,
  onVer,
  onEditar,
  onEliminar,
}) {
  const [rolPendiente, setRolPendiente] = useState(null)
  const [procesando, setProcesando] = useState(false)
  const [errorText, setErrorText] = useState('')

  const ejecutando = useRef(false)
  const ocupado = submitting || procesando
  const activando = rolPendiente?.estado === 'Inactivo'

  function solicitarCambio(rol) {
    if (ocupado || bloqueoCambioEstado(rol)) return

    setErrorText('')
    setRolPendiente(rol)
  }

  function cancelarCambio() {
    if (ocupado || ejecutando.current) return

    setRolPendiente(null)
    setErrorText('')
  }

  async function confirmarCambio() {
    if (!rolPendiente || ocupado || ejecutando.current) return

    const actual = roles.find(rol => rol.id === rolPendiente.id)

    // Comprueba nuevamente las restricciones antes de guardar.
    if (
      !actual ||
      actual.estado !== rolPendiente.estado ||
      bloqueoCambioEstado(actual)
    ) {
      setErrorText(
        'El rol cambió o ya no cumple las condiciones. Cancela e intenta nuevamente.'
      )
      return
    }

    ejecutando.current = true
    setProcesando(true)
    setErrorText('')

    try {
      await onToggleEstado(actual.id, rolPendiente.estado)
      setRolPendiente(null)
    } catch (error) {
      setErrorText(
        error.message || 'No se pudo cambiar el estado del rol.'
      )
    } finally {
      ejecutando.current = false
      setProcesando(false)
    }
  }

  return (
    <>
      <TableContainer sx={{ width: '100%', overflowX: 'auto' }}>
        <Table
          size="small"
          aria-label="Listado de roles"
          sx={{ minWidth: 560 }}
        >
          <TableHead>
            <TableRow>
              {columnas.map(({ nombre, align, width }) => (
                <TableCell key={nombre} align={align} sx={{ ...headCellSx, width }}>
                  {nombre}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {/* Indicadores de carga */}
            {loading && Array.from({ length: 6 }, (_, index) => (
              <TableRow key={`loading-${index}`}>
                {columnas.map(({ nombre }) => (
                  <TableCell key={nombre} sx={cellSx}>
                    <Skeleton variant="rounded" height={28} width="80%" />
                  </TableCell>
                ))}
              </TableRow>
            ))}

            {/* Estado vacío */}
            {!loading && !roles.length && (
              <TableRow>
                <TableCell colSpan={columnas.length} sx={{ py: 4, textAlign: 'center' }}>
                  <Box
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 1,
                      color: 'text.secondary',
                    }}
                  >
                    <SearchX size={30} />
                    <Typography fontWeight={600} fontSize={14}>
                      {search.trim() ? 'No se encontraron roles' : 'No hay roles disponibles'}
                    </Typography>
                    <Typography variant="caption">
                      {search.trim() ? 'Intenta realizar otra búsqueda.' : 'Los roles registrados aparecerán aquí.'}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            )}

            {!loading && roles.map(rol => {
              const esGerente = rol.id === GERENTE_ID
              const activo = rol.estado === 'Activo'
              const bloqueoEstado = bloqueoCambioEstado(rol)
              const bloqueoEliminar = motivoBloqueoEliminar(rol)
              const motivoEstado = bloqueoEstado || (activo ? 'Desactivar rol' : 'Activar rol')

              return (
                <TableRow
                  key={rol.id}
                  hover
                  sx={{ '&:last-child td': { borderBottom: 0 } }}
                >
                  <TableCell sx={{ ...cellSx, fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{rol.id}</TableCell>

                  {/* Nombre del rol */}
                  <TableCell sx={cellSx}>
                    <Typography
                      fontSize={13}
                      fontWeight={600}
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {rol.nombre}
                    </Typography>
                  </TableCell>

                  {/* Usuarios asociados */}
                  <TableCell sx={cellSx} align="center">
                    <Tooltip
                      title={
                        rol.usuariosAsignados == null ||
                          rol.usuariosActivos == null
                          ? 'Asignaciones no disponibles'
                          : `${rol.usuariosActivos} activos y ${rol.usuariosAsignados - rol.usuariosActivos
                          } inactivos`
                      }
                    >
                      <Typography component="span" fontSize={13}>
                        {rol.usuariosAsignados ?? '—'}
                      </Typography>
                    </Tooltip>
                  </TableCell>

                  {/* Estado del rol */}
                  <TableCell sx={cellSx}>
                    <EstadoSwitch
                      activo={activo}
                      nombre={rol.nombre}
                      disabled={ocupado || Boolean(bloqueoEstado)}
                      motivo={motivoEstado}
                      onChange={() => solicitarCambio(rol)}
                    />
                  </TableCell>

                  {/* Acciones disponibles */}
                  <TableCell sx={cellSx} align="right">
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: 0.25,
                      }}
                    >
                      <Accion
                        titulo="Ver detalle"
                        icono={Eye}
                        disabled={ocupado}
                        onClick={() => onVer(rol)}
                      />

                      <Accion
                        titulo={esGerente
                          ? 'El Gerente no se puede modificar.'
                          : 'Editar rol'}
                        icono={Pencil}
                        disabled={ocupado || esGerente}
                        onClick={() => onEditar(rol)}
                      />

                      <Accion
                        titulo={bloqueoEliminar || 'Eliminar rol'}
                        icono={Trash2}
                        color="error.main"
                        disabled={ocupado || Boolean(bloqueoEliminar)}
                        onClick={() => onEliminar(rol)}
                      />
                    </Box>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <ConfirmDialog
        open={Boolean(rolPendiente)}
        onClose={cancelarCambio}
        onConfirm={confirmarCambio}
        title={activando ? '¿Reactivar rol?' : '¿Desactivar rol?'}
        description={
          <>
            Estás a punto de cambiar el estado del rol a {activando ? 'Activo' : 'Inactivo'}.
            <br />
            <strong>{rolPendiente?.nombre}</strong>
            <Box component="p" sx={{ mt: 1, mb: 0 }}>
              {activando
                ? 'El rol volverá a estar disponible para asignaciones. La reactivación de cada cuenta tiene sus propios requisitos.'
                : 'No podrás asignar el rol ni reactivar los usuarios asociados. Los registros existentes se conservarán.'}
            </Box>
          </>
        }
        variant={activando ? 'activate' : 'deactivate'}
        confirmColor={activando ? 'primary' : 'warning'}
        confirmText={activando ? 'Reactivar' : 'Desactivar'}
        loading={ocupado}
        errorText={errorText}
      />
    </>
  )
}
