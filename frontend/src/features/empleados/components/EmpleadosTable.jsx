import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Box,
  Typography,
  IconButton,
  Tooltip,
  Skeleton,
} from '@mui/material'

import { Eye, Pencil } from 'lucide-react'

import UserAvatar from '@shared/components/UserAvatar'
import EstadoSwitch from '@shared/ui/EstadoSwitch'
import { motivoBloqueoBajaEmpleado } from '../../usuarios/services/usuariosService'

const COLUMNAS = [
  'ID',
  'Empleado',
  'Documento',
  'Teléfono',
  'Estado laboral',
  'Acciones',
]

const headCellSx = {
  typography: 'overline',
  color: 'text.secondary',
  whiteSpace: 'nowrap',
  py: 1,
}

// Filas temporales durante la carga.
function FilasCarga() {
  return Array.from({ length: 6 }, (_, index) => (
    <TableRow key={index}>
      {COLUMNAS.map(columna => <TableCell key={columna}><Skeleton height={34} /></TableCell>)}
    </TableRow>
  ))
}

// Acciones con estilo uniforme.
function Accion({ icon: Icon, label, onClick, disabled }) {
  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          size="small"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          sx={{
            color: 'text.secondary',
            '&:hover': { color: 'primary.main' },
          }}
        >
          <Icon size={18} />
        </IconButton>
      </span>
    </Tooltip>
  )
}

export default function EmpleadosTable({
  empleados = [],
  loading = false,
  submitting = false,
  onView,
  onEdit,
  onCambiarEstado,
  hayFiltrosActivos = false,
}) {
  return (
    <Box
      sx={{
        width: '100%',
        overflowX: 'auto',
      }}
    >
      <Table
        size="small"
        sx={{
          '& .MuiTableBody-root .MuiTableCell-root': {
            py: 0.25,
            verticalAlign: 'middle',
          },
        }}
      >
        <TableHead>
          <TableRow>
            {COLUMNAS.map((columna, index) => (
              <TableCell
                key={columna}
                sx={headCellSx}
                align={index === COLUMNAS.length - 1 ? 'right' : 'left'}
              >
                {columna}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>

        <TableBody>
          {loading ? (
            <FilasCarga />
          ) : empleados.length === 0 ? (
            <TableRow>
              <TableCell colSpan={COLUMNAS.length}>
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {hayFiltrosActivos ? 'No se encontraron empleados con los filtros aplicados.' : 'No hay empleados registrados.'}
                  </Typography>
                </Box>
              </TableCell>
            </TableRow>
          ) : (
            empleados.map(empleado => {
              const tieneCuenta = empleado.id_usuario != null
              const motivo = motivoBloqueoBajaEmpleado(empleado)

              return (
                <TableRow
                  key={empleado.id}
                  hover
                  sx={{
                    '&:last-child td': { borderBottom: 0 },
                  }}
                >
                  <TableCell sx={{ fontVariantNumeric: 'tabular-nums' }}>{empleado.id}</TableCell>
                  {/* Información del empleado. */}
                  <TableCell>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        minWidth: 180,
                      }}
                    >
                      <UserAvatar name={empleado.nombre} />

                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          variant="body1"
                          sx={{
                            fontWeight: 600,
                            lineHeight: 1.4,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {empleado.nombre}
                        </Typography>

                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.6,
                          }}
                        >
                          <Box
                            sx={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              bgcolor: tieneCuenta
                                ? 'success.main'
                                : 'text.disabled',
                            }}
                          />

                          <Typography
                            variant="caption"
                            color={tieneCuenta
                              ? 'success.main'
                              : 'text.secondary'}
                          >
                            {tieneCuenta
                              ? 'Cuenta vinculada'
                              : 'Sin cuenta'}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  </TableCell>

                  {/* Documento de identidad. */}
                  <TableCell>
                    <Typography variant="body2">
                      {empleado.tipoDocumento}
                    </Typography>

                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="div"
                    >
                      {empleado.documento}
                    </Typography>
                  </TableCell>

                  {/* Información de contacto. */}
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      {empleado.telefono}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <EstadoSwitch
                      activo={empleado.estado === 'Activo'}
                      nombre={empleado.nombre}
                      disabled={submitting || Boolean(motivo) || !onCambiarEstado}
                      motivo={motivo}
                      onChange={() => onCambiarEstado?.(empleado)}
                    />
                  </TableCell>

                  {/* Acciones disponibles. */}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Accion
                      icon={Eye}
                      label="Ver detalle"
                      onClick={() => onView(empleado)}
                      disabled={submitting}
                    />

                    {onEdit && (
                      <Accion
                        icon={Pencil}
                        label="Editar empleado"
                        onClick={() => onEdit(empleado)}
                        disabled={submitting}
                      />
                    )}
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
    </Box>
  )
}
