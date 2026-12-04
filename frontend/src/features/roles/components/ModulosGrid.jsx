import { useLayoutEffect, useRef } from 'react'
import {
  Box,
  Typography,
  Checkbox,
  FormControlLabel,
  Button,
  LinearProgress,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import {
  CheckCheck,
  ListX,
  Lock,
} from 'lucide-react'
import { getModuleIcon } from '@shared/utils/moduleIcons'
import {
  MODULOS,
  PRIVILEGIOS_POR_MODULO,
} from '../services/rolesService'

const TOTAL_PRIVILEGIOS = MODULOS.reduce(
  (total, modulo) =>
    total + PRIVILEGIOS_POR_MODULO[modulo].length,
  0
)

const checkboxSx = {
  p: 0.6,
  '& .MuiSvgIcon-root': {
    fontSize: 19,
  },
}

export default function ModulosGrid({
  privilegios = {},
  privilegiosProtegidos = {},
  onPrivilegiosChange,
  disabled = false,
}) {
  const cuadriculaRef = useRef(null)

  useLayoutEffect(() => {
    const cuadricula = cuadriculaRef.current
    if (typeof ResizeObserver !== 'function') return

    const tarjetas = Array.from(cuadricula.children)

    function ajustarFilas() {
      const separacion = parseFloat(getComputedStyle(cuadricula).columnGap)
      const alturas = tarjetas.map(tarjeta => tarjeta.getBoundingClientRect().height)

      // Cada tarjeta ocupa una sola columna. Las filas de 1 px permiten
      // colocar la siguiente tarjeta en el primer espacio vertical libre.
      tarjetas.forEach((tarjeta, indice) => {
        const filas = Math.ceil(alturas[indice] + separacion)
        tarjeta.style.gridRowEnd = `span ${Math.max(1, filas)}`
      })
      cuadricula.dataset.masonry = ''
    }

    ajustarFilas()
    const observador = new ResizeObserver(ajustarFilas)
    tarjetas.forEach(tarjeta => observador.observe(tarjeta, { box: 'border-box' }))

    return () => {
      observador.disconnect()
      delete cuadricula.dataset.masonry
      tarjetas.forEach(tarjeta => tarjeta.style.removeProperty('grid-row-end'))
    }
  }, [])

  // Obtiene únicamente los permisos válidos de cada módulo.
  const obtenerIds = modulo =>
    PRIVILEGIOS_POR_MODULO[modulo].map(({ id }) => id)

  const obtenerProtegidos = modulo =>
    obtenerIds(modulo).filter(id =>
      privilegiosProtegidos[modulo]?.includes(id)
    )

  const obtenerSeleccionados = modulo =>
    obtenerIds(modulo).filter(id =>
      privilegios[modulo]?.includes(id) ||
      privilegiosProtegidos[modulo]?.includes(id)
    )

  const totalSeleccionados = MODULOS.reduce(
    (total, modulo) =>
      total + obtenerSeleccionados(modulo).length,
    0
  )

  const totalProtegidos = MODULOS.reduce(
    (total, modulo) =>
      total + obtenerProtegidos(modulo).length,
    0
  )

  const modulosAsignados = MODULOS.filter(
    modulo => obtenerSeleccionados(modulo).length > 0
  ).length

  const porcentaje = TOTAL_PRIVILEGIOS
    ? (totalSeleccionados / TOTAL_PRIVILEGIOS) * 100
    : 0

  // Garantiza que ninguna selección retire permisos protegidos.
  function actualizar(nuevos) {
    if (disabled) return

    const resultado = Object.fromEntries(
      MODULOS.map(modulo => [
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
        MODULOS.map(modulo => [
          modulo,
          obtenerIds(modulo),
        ])
      )
    )
  }

  function deseleccionarTodos() {
    actualizar(privilegiosProtegidos)
  }

  return (
    <Box sx={{ width: '100%', minWidth: 0 }}>
      <Box sx={{ mb: 1.25 }}>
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
                {totalSeleccionados}/{TOTAL_PRIVILEGIOS}
              </Box> privilegios seleccionados · {modulosAsignados}/{MODULOS.length} módulos asignados
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            <Button
              size="small"
              startIcon={<CheckCheck size={16} />}
              onClick={seleccionarTodos}
              disabled={disabled || totalSeleccionados === TOTAL_PRIVILEGIOS}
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

      {/* Tarjetas de módulos */}
      <Box
        ref={cuadriculaRef}
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(3, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          gap: 1,
          alignItems: 'start',
          '&[data-masonry]': {
            gridAutoRows: '1px',
            gridAutoFlow: 'row dense',
            rowGap: 0,
          },
        }}
      >
        {MODULOS.map(modulo => {
          const Icono = getModuleIcon(modulo)
          const opciones = PRIVILEGIOS_POR_MODULO[modulo]
          const seleccionados = obtenerSeleccionados(modulo)
          const protegidos = obtenerProtegidos(modulo)

          const cantidad = seleccionados.length
          const total = opciones.length
          const completo = total > 0 && cantidad === total
          const parcial = cantidad > 0 && cantidad < total
          const asignado = cantidad > 0
          const bloqueado = protegidos.length === total

          return (
            <Box
              key={modulo}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0,
                containerType: 'inline-size',
                border: 1,
                borderColor: asignado
                  ? 'primary.main'
                  : 'divider',
                borderRadius: 2,
                overflow: 'hidden',
                bgcolor: 'background.paper',
              }}
            >
              {/* Encabezado de la tarjeta */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1,
                  py: 0.5,
                  bgcolor: theme =>
                    asignado
                      ? alpha(theme.palette.primary.main, 0.05)
                      : theme.palette.action.hover,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 1.5,
                    color: asignado
                      ? 'primary.main'
                      : 'text.secondary',
                    bgcolor: theme =>
                      alpha(
                        theme.palette.primary.main,
                        asignado ? 0.12 : 0.05
                      ),
                  }}
                >
                  <Icono size={17} aria-hidden="true" />
                </Box>

                <Typography
                  variant="body2"
                  fontWeight={700}
                  sx={{ flex: 1, minWidth: 0, lineHeight: 1.3, overflowWrap: 'anywhere' }}
                >
                  {modulo}
                </Typography>

                {protegidos.length > 0 && (
                  <Box
                    component="span"
                    title="Contiene privilegios protegidos"
                    sx={{
                      display: 'flex',
                      color: 'text.secondary',
                    }}
                  >
                    <Lock size={14} />
                  </Box>
                )}

                <Typography
                  fontSize={12}
                  fontWeight={700}
                  color={
                    asignado
                      ? 'primary.main'
                      : 'text.secondary'
                  }
                >
                  {cantidad}/{total}
                </Typography>
              </Box>

              {/* Selección por módulo */}
              <Box sx={{ px: 0.75 }}>
                <FormControlLabel
                  sx={{ m: 0, minHeight: 30 }}
                  control={
                    <Checkbox
                      size="small"
                      checked={completo}
                      indeterminate={parcial}
                      disabled={disabled || bloqueado}
                      onChange={(_, checked) =>
                        seleccionarModulo(modulo, checked)
                      }
                      sx={checkboxSx}
                    />
                  }
                  label={
                    <Typography fontSize={12} fontWeight={600}>
                      {bloqueado
                        ? 'Módulo protegido'
                        : 'Seleccionar módulo'}
                    </Typography>
                  }
                />
              </Box>

              {/* Privilegios individuales */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  '@container (min-width: 225px)': {
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  },
                  alignContent: 'start',
                  gap: 0.5,
                  px: 0.75,
                  pb: 0.75,
                }}
              >
                {opciones.map(({ id, nombre }) => {
                  const protegido = protegidos.includes(id)

                  return (
                    <FormControlLabel
                      key={id}
                      sx={{
                        m: 0,
                        minWidth: 0,
                        alignItems: 'center',
                        minHeight: 30,
                        '& .MuiFormControlLabel-label': {
                          minWidth: 0,
                        },
                      }}
                      control={
                        <Checkbox
                          size="small"
                          checked={seleccionados.includes(id)}
                          disabled={disabled || protegido}
                          onChange={(_, checked) =>
                            cambiarPrivilegio(
                              modulo,
                              id,
                              checked
                            )
                          }
                          sx={checkboxSx}
                        />
                      }
                      label={
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                          }}
                        >
                          <Typography
                            fontSize={11.5}
                            sx={{ lineHeight: 1.35, overflowWrap: 'anywhere' }}
                            color="text.secondary"
                          >
                            {nombre}
                          </Typography>

                          {protegido && (
                            <Box
                              component="span"
                              title="Privilegio protegido"
                              sx={{
                                display: 'flex',
                                flexShrink: 0,
                                color: 'text.secondary',
                              }}
                            >
                              <Lock size={11} />
                            </Box>
                          )}
                        </Box>
                      }
                    />
                  )
                })}
              </Box>

            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
