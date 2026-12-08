import { useState } from 'react'
import {
  Box,
  Typography,
  Checkbox,
  FormControlLabel,
  Button,
  LinearProgress,
} from '@mui/material'
import {
  CheckCheck,
  ListX,
  Lock,
} from 'lucide-react'
import PanelModulos from './PanelModulos'
import {
  MODULOS,
  PRIVILEGIOS_POR_MODULO,
  privilegiosPermitidosRol,
} from '../services/rolesService'

const ALTO_PRIVILEGIOS = 70 + 32 * Math.max(...MODULOS.map(nombre => PRIVILEGIOS_POR_MODULO[nombre].length))

const checkboxSx = {
  p: 0.6,
  '& .MuiSvgIcon-root': {
    fontSize: 19,
  },
}

export default function ModulosGrid({
  idRol,
  privilegios = {},
  privilegiosProtegidos = {},
  onPrivilegiosChange,
  disabled = false,
}) {
  const modulosDisponibles = MODULOS.filter(modulo => privilegiosPermitidosRol(idRol, modulo).length > 0)
  const [moduloActivo, setModuloActivo] = useState(modulosDisponibles[0])

  // Obtiene únicamente los permisos válidos de cada módulo.
  const obtenerIds = modulo =>
    privilegiosPermitidosRol(idRol, modulo)

  const obtenerProtegidos = modulo =>
    obtenerIds(modulo).filter(id =>
      privilegiosProtegidos[modulo]?.includes(id)
    )

  const obtenerSeleccionados = modulo =>
    obtenerIds(modulo).filter(id =>
      privilegios[modulo]?.includes(id) ||
      privilegiosProtegidos[modulo]?.includes(id)
    )

  const totalDisponible = modulosDisponibles.reduce((total, modulo) => total + obtenerIds(modulo).length, 0)
  const totalSeleccionados = modulosDisponibles.reduce(
    (total, modulo) =>
      total + obtenerSeleccionados(modulo).length,
    0
  )

  const totalProtegidos = modulosDisponibles.reduce(
    (total, modulo) =>
      total + obtenerProtegidos(modulo).length,
    0
  )

  const modulosAsignados = modulosDisponibles.filter(
    modulo => obtenerSeleccionados(modulo).length > 0
  ).length

  const porcentaje = totalDisponible
    ? (totalSeleccionados / totalDisponible) * 100
    : 0

  // Garantiza que ninguna selección retire permisos protegidos.
  function actualizar(nuevos) {
    if (disabled) return

    const resultado = Object.fromEntries(
      modulosDisponibles.map(modulo => [
        modulo,
        obtenerIds(modulo).filter(id =>
          nuevos[modulo]?.includes(id) ||
          privilegiosProtegidos[modulo]?.includes(id)
        ),
      ]).filter(([, ids]) => ids.length > 0)
    )

    onPrivilegiosChange(resultado)
  }

  function cambiarPrivilegio(modulo, id, checked) {
    if (
      disabled ||
      obtenerProtegidos(modulo).includes(id)
    ) return

    const actuales = obtenerSeleccionados(modulo)

    actualizar({
      ...privilegios,
      [modulo]: checked
        ? [...new Set([...actuales, id])]
        : actuales.filter(item => item !== id),
    })
  }

  function seleccionarModulo(modulo, checked) {
    actualizar({
      ...privilegios,
      [modulo]: checked
        ? obtenerIds(modulo)
        : obtenerProtegidos(modulo),
    })
  }

  function seleccionarTodos() {
    actualizar(
      Object.fromEntries(
        modulosDisponibles.map(modulo => [
          modulo,
          obtenerIds(modulo),
        ])
      )
    )
  }

  function deseleccionarTodos() {
    actualizar(privilegiosProtegidos)
  }

  const opciones = PRIVILEGIOS_POR_MODULO[moduloActivo].filter(({ id }) => obtenerIds(moduloActivo).includes(id))
  const seleccionados = obtenerSeleccionados(moduloActivo)
  const protegidos = obtenerProtegidos(moduloActivo)
  const completo = seleccionados.length === opciones.length
  const parcial = seleccionados.length > 0 && !completo
  const bloqueado = protegidos.length === opciones.length

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minWidth: 0, minHeight: 0 }}>
      <Box sx={{ mb: 1, flexShrink: 0 }}>
        <Box sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', columnGap: 1.25, rowGap: 0.5, mb: 0.75,
        }}>
          <Box>
            <Typography component="h3" fontWeight={700} fontSize={14}>
              Módulos y privilegios
            </Typography>
            <Typography variant="caption" color="text.secondary">
              <Box component="span" sx={{ fontWeight: 700, color: 'text.primary' }}>
                {totalSeleccionados}/{totalDisponible}
              </Box> privilegios seleccionados · {modulosAsignados}/{modulosDisponibles.length} módulos asignados
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            <Button
              size="small"
              startIcon={<CheckCheck size={16} />}
              onClick={seleccionarTodos}
              disabled={disabled || totalSeleccionados === totalDisponible}
            >
              Seleccionar todos
            </Button>
            <Button
              size="small"
              color="inherit"
              startIcon={<ListX size={16} />}
              onClick={deseleccionarTodos}
              disabled={disabled || totalSeleccionados === totalProtegidos}
            >
              Deseleccionar todos
            </Button>
          </Box>
        </Box>
        <LinearProgress
          variant="determinate"
          value={porcentaje}
          aria-label="Privilegios seleccionados"
          sx={{ height: 4, borderRadius: 2, bgcolor: 'action.hover' }}
        />
        {totalProtegidos > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            {totalProtegidos} privilegios protegidos. Los privilegios protegidos no pueden desmarcarse.
          </Typography>
        )}
      </Box>

      <PanelModulos
        modulos={modulosDisponibles.map(nombre => ({
          nombre, cantidad: obtenerSeleccionados(nombre).length, total: obtenerIds(nombre).length,
        }))}
        activo={moduloActivo} onChange={setModuloActivo} disabled={disabled} editable
        altoMinimo={ALTO_PRIVILEGIOS}
      >
        <Typography variant="caption" color="text.secondary">
          {seleccionados.length}/{opciones.length} seleccionados
        </Typography>

          <FormControlLabel
            sx={{ m: 0, minHeight: 34 }}
            control={
              <Checkbox size="small" checked={completo} indeterminate={parcial}
                disabled={disabled || bloqueado}
                onChange={(_, checked) => seleccionarModulo(moduloActivo, checked)}
                slotProps={{ input: { 'aria-checked': parcial ? 'mixed' : completo } }}
                sx={checkboxSx}
              />
            }
            label={<Typography variant="body2" fontWeight={600}>{bloqueado ? 'Módulo protegido' : 'Seleccionar módulo'}</Typography>}
          />

          <Box sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            columnGap: 1, rowGap: 0.25, borderTop: 1, borderColor: 'divider', pt: 0.25,
          }}>
            {opciones.map(({ id, nombre }) => {
              const protegido = protegidos.includes(id)
              return (
                <FormControlLabel
                  key={moduloActivo + '/' + id}
                  sx={{ m: 0, minWidth: 0, minHeight: 30 }}
                  control={
                    <Checkbox size="small" checked={seleccionados.includes(id)}
                      disabled={disabled || protegido}
                      onChange={(_, checked) => cambiarPrivilegio(moduloActivo, id, checked)}
                      sx={checkboxSx}
                    />
                  }
                  label={
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Typography component="span" variant="body2" fontWeight={500}
                        color={disabled || protegido ? 'text.disabled' : 'text.primary'}
                        sx={{ overflowWrap: 'anywhere' }}>
                        {nombre}
                      </Typography>
                      {protegido && <Lock size={13} aria-label="Privilegio protegido" />}
                    </Box>
                  }
                />
              )
            })}
          </Box>
      </PanelModulos>
    </Box>
  )
}
