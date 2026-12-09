import { excedeLimitePassword, ERROR_LIMITE_PASSWORD } from '../../auth/utils/authValidations'
import { validarNavegacion } from '../../../shared/utils/validarNavegacion.js'
import { useRef, useState } from 'react'
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import {
  KeyRound,
  LockKeyhole,
  Eye,
  EyeOff,
} from 'lucide-react'

import { useTheme } from '@mui/material/styles'
import PasswordRequirements from '../../auth/components/PasswordRequirements'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import { erroresCambioPassword, ErrorUsuario } from '../services/usuariosService'

const EMPTY_FORM = {
  actual: '',
  nueva: '',
  confirmar: '',
}

const EMPTY_MOSTRAR = {
  actual: false,
  nueva: false,
  confirmar: false,
}

const CAMPOS = [
  { id: 'actual', label: 'Contraseña actual' },
  { id: 'nueva', label: 'Nueva contraseña' },
  { id: 'confirmar', label: 'Confirmar nueva contraseña' },
]

const inputSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: 'background.alt',
    borderRadius: '8px',
    minHeight: 40,

    '& fieldset': {
      borderColor: 'divider',
    },

    '&:hover fieldset': {
      borderColor: 'text.secondary',
    },

    '&.Mui-focused fieldset': {
      borderColor: 'primary.main',
    },

    '&.Mui-error fieldset': {
      borderColor: 'error.main',
    },
  },

  '& .MuiFormHelperText-root': {
    fontSize: 11,
    mx: 0,
  },

  '& input:-webkit-autofill': {
    WebkitBoxShadow: (theme) =>
      `0 0 0 100px ${theme.palette.background.alt} inset`,
    WebkitTextFillColor: (theme) =>
      theme.palette.text.primary,
  },
}

// Al abrir o cerrar, el formulario se monta de nuevo: las contraseñas escritas no se conservan
export default function CambiarPasswordDialog(props) {
  const [version, setVersion] = useState(0)
  const [abiertoAntes, setAbiertoAntes] = useState(props.open)
  if (props.open !== abiertoAntes) {
    setAbiertoAntes(props.open)
    setVersion((v) => v + 1)
  }
  return <FormularioCambiarPassword key={version} {...props} />
}

function FormularioCambiarPassword({
  open,
  onClose,
  onSubmit,
  onError,
  submitting = false,
}) {
  const isDark = useTheme().palette.mode === 'dark'
  const [limitesPassword, setLimitesPassword] = useState({})
  const [form, setForm] = useState(EMPTY_FORM)
  const [mostrar, setMostrar] = useState(EMPTY_MOSTRAR)
  const [tocados, setTocados] = useState({})
  const [confirmacion, setConfirmacion] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const enviando = useRef(false)

  const ocupado = submitting || guardando

  const hayCambios = Object.values(form).some(Boolean)

  const errores = erroresCambioPassword(form)
  for (const campo of Object.keys(limitesPassword)) {
    if (limitesPassword[campo]) errores[campo] = limitesPassword[campo]
  }

  const marcarCampo = (campo) => {
    setTocados((prev) => ({
      ...prev,
      [campo]: true,
    }))
  }

  const cambiarCampo = (campo) => (event) => {
    const valor = event.target.value
    marcarCampo(campo)
    if (campo !== 'actual') {
      const excede = excedeLimitePassword(valor)
      setLimitesPassword(prev => ({ ...prev, [campo]: excede ? ERROR_LIMITE_PASSWORD : '' }))
      if (excede) return
    }

    setForm((prev) => ({
      ...prev,
      [campo]: valor,
    }))
  }

  const toggleMostrar = (campo) => {
    setMostrar((prev) => ({
      ...prev,
      [campo]: !prev[campo],
    }))
  }

  const manejarTab = campo => event => validarNavegacion(event, errores[campo], () => marcarCampo(campo))

  const validarFormulario = () => {
    setTocados(
      Object.fromEntries(
        CAMPOS.map(({ id }) => [id, true])
      )
    )

    const primerError = CAMPOS.find(
      ({ id }) => errores[id]
    )

    if (primerError) {
      onError?.()

      requestAnimationFrame(() => {
        document
          .getElementById(`password-${primerError.id}`)
          ?.focus()
      })

      return false
    }

    return true
  }

  const guardar = async () => {
    if (ocupado || enviando.current) return
    if (!validarFormulario()) return

    enviando.current = true
    setGuardando(true)
    setConfirmacion(null)

    try {
      const resultado = await onSubmit({
        actual: form.actual,
        nueva: form.nueva,
        confirmar: form.confirmar,
      })

      if (resultado !== false) {
        setLimitesPassword({})
        setForm({ ...EMPTY_FORM })
        setMostrar({ ...EMPTY_MOSTRAR })
        setTocados({})
      }
    } catch (error) {
      onError?.(
        error instanceof ErrorUsuario ? error.message : 'No se pudo cambiar la contraseña.'
      )
    } finally {
      enviando.current = false
      setGuardando(false)
    }
  }

  const manejarSubmit = (event) => {
    event.preventDefault()

    if (ocupado) return
    if (!validarFormulario()) return

    setMostrar({ ...EMPTY_MOSTRAR })
    setConfirmacion('guardar')
  }

  const cancelar = () => {
    if (ocupado) return

    if (hayCambios) {
      setMostrar({ ...EMPTY_MOSTRAR })
      setConfirmacion('salir')
    } else {
      onClose()
    }
  }

  const limpiar = () => {
    setLimitesPassword({})
    setForm({ ...EMPTY_FORM })
    setMostrar({ ...EMPTY_MOSTRAR })
    setTocados({})
    setConfirmacion(null)
  }

  const confirmarAccion = () => {
    if (ocupado) return

    if (confirmacion === 'guardar') {
      guardar()
      return
    }

    if (confirmacion === 'limpiar') {
      limpiar()
      return
    }

    if (confirmacion === 'salir') {
      limpiar()
      onClose()
    }
  }

  const esGuardar = confirmacion === 'guardar'
  const esLimpiar = confirmacion === 'limpiar'

  const tituloConfirmacion = esGuardar
    ? '¿Cambiar tu contraseña?'
    : esLimpiar
      ? '¿Limpiar el formulario?'
      : '¿Salir sin guardar?'

  const descripcionConfirmacion = esGuardar
    ? 'Desde ahora iniciarás sesión con la nueva contraseña.'
    : esLimpiar
      ? 'Se eliminarán los datos ingresados en el formulario.'
      : 'Los datos ingresados se perderán.'

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown') cancelar()
        }}
        fullWidth
        maxWidth="xs"
        aria-labelledby="cambiar-password-titulo"
        slotProps={{
          paper: {
            sx: { borderRadius: 3 },
          },
        }}
      >
        <Box
          component="form"
          noValidate
          onSubmit={manejarSubmit}
        >
          <DialogTitle>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'center' }}
            >
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 2,
                  bgcolor: 'action.hover',
                  color: 'primary.main',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <KeyRound size={20} />
              </Box>

              <Box>
                <Typography
                  id="cambiar-password-titulo"
                  sx={{
                    fontSize: 17,
                    fontWeight: 700,
                  }}
                >
                  Cambiar contraseña
                </Typography>

                <Typography
                  variant="body2"
                  color="text.secondary"
                >
                  Actualiza la contraseña de tu cuenta.
                </Typography>
              </Box>
            </Stack>
          </DialogTitle>

          <Divider />

          <DialogContent sx={{ py: 2 }}>
            <Stack spacing={1.5}>
              {CAMPOS.map(({ id, label }) => (
                <Box key={id}>
                  <Typography
                    component="label"
                    htmlFor={`password-${id}`}
                    sx={{
                      display: 'block',
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 0.5,
                      color: 'text.secondary',
                      textTransform: 'uppercase',
                      mb: 0.5,
                    }}
                  >
                    {label}

                    <Box
                      component="span"
                      sx={{
                        color: 'error.main',
                        ml: 0.5,
                      }}
                    >
                      *
                    </Box>
                  </Typography>

                  <TextField
                    id={`password-${id}`}
                    name={id}
                    fullWidth
                    required
                    size="small"
                    type={mostrar[id] ? 'text' : 'password'}
                    value={form[id]}
                    onChange={cambiarCampo(id)}
                    onBlur={() => marcarCampo(id)}
                    onKeyDown={manejarTab(id)}
                    placeholder={`Ingresa ${label.toLowerCase()}`}
                    error={Boolean(tocados[id] && errores[id])}
                    helperText={tocados[id] ? errores[id] : ''}
                    disabled={ocupado}
                    autoComplete={
                      id === 'actual'
                        ? 'current-password'
                        : 'new-password'
                    }
                    sx={inputSx}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockKeyhole size={17} />
                          </InputAdornment>
                        ),

                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              size="small"
                              edge="end"
                              type="button"
                              disabled={ocupado}
                              onMouseDown={(event) =>
                                event.preventDefault()
                              }
                              onClick={() => toggleMostrar(id)}
                              aria-label={
                                mostrar[id]
                                  ? `Ocultar ${label.toLowerCase()}`
                                  : `Mostrar ${label.toLowerCase()}`
                              }
                              aria-pressed={mostrar[id]}
                            >
                              {mostrar[id]
                                ? <EyeOff size={17} />
                                : <Eye size={17} />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {id === 'nueva' && (
                    <Box sx={{ mt: 1.25 }}>
                      <PasswordRequirements password={form.nueva} limiteExcedido={Boolean(limitesPassword.nueva)} isDark={isDark} />
                    </Box>
                  )}
                </Box>
              ))}

              <Typography
                variant="caption"
                color="text.secondary"
              >
                Los campos marcados con * son obligatorios.
              </Typography>
            </Stack>
          </DialogContent>

          <Divider />

          <DialogActions sx={{ px: 2.5, py: 2, gap: 0.5 }}>
            <Button
              color="inherit"
              disabled={ocupado || !hayCambios}
              onClick={() => setConfirmacion('limpiar')}
              sx={{ mr: 'auto' }}
            >
              Limpiar
            </Button>

            <Button
              color="inherit"
              disabled={ocupado}
              onClick={cancelar}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={ocupado}
              startIcon={
                ocupado
                  ? <CircularProgress size={15} color="inherit" />
                  : <KeyRound size={15} />
              }
            >
              {ocupado ? 'Guardando...' : 'Actualizar'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Box onKeyDown={event => {
        if (event.key === 'Escape' && confirmacion && !ocupado) {
          event.stopPropagation()
          setConfirmacion(null)
        }
      }}>
        <ConfirmDialog
          open={Boolean(confirmacion)}
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarAccion}
          title={tituloConfirmacion}
          description={descripcionConfirmacion}
          variant={esGuardar ? 'save' : esLimpiar ? 'clear' : 'discard'}
          confirmText={esGuardar ? 'Cambiar contraseña' : esLimpiar ? 'Limpiar' : 'Salir sin guardar'}
          primaryAction={esGuardar ? 'confirm' : 'cancel'}
          loading={ocupado}
        />
      </Box>
    </>
  )
}