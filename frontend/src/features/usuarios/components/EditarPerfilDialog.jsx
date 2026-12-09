import { AVISO_EDICION } from '@shared/components/textosConfirmacion'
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
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import {
  Pencil,
  Mail,
  Phone,
} from 'lucide-react'

import ConfirmDialog from '@shared/components/ConfirmDialog'
import { validarTelefonoEmpleado } from '../../empleados/services/empleadosService'
import { EMAIL_MAX_LENGTH } from '../../auth/utils/authValidations'
import { ErrorUsuario, normalizarEmail } from '../services/usuariosService'
import { validarCampo } from '@features/auth/utils/authValidations'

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

function normalizarDatos(data, esEmpleado) {
  return {
    email: normalizarEmail(data.email),
    ...(esEmpleado && {
      telefono: String(data.telefono ?? '').trim(),
    }),
  }
}

function Campo({ label, id, children }) {
  return (
    <Box>
      <Typography
        component="label"
        htmlFor={id}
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
          sx={{ color: 'error.main', ml: 0.5 }}
        >
          *
        </Box>
      </Typography>

      {children}
    </Box>
  )
}

// Cada vez que se abre, el formulario se monta de nuevo con los datos actuales de la cuenta
export default function EditarPerfilDialog(props) {
  const [version, setVersion] = useState(0)
  const [abiertoAntes, setAbiertoAntes] = useState(props.open)
  if (props.open !== abiertoAntes) {
    setAbiertoAntes(props.open)
    if (props.open) setVersion((v) => v + 1)
  }
  return <FormularioEditarPerfil key={version} {...props} />
}

function FormularioEditarPerfil({
  open,
  initialData,
  onClose,
  onSubmit,
  onError,
  submitting = false,
}) {
  const [inicial] = useState(() => ({
    email: initialData?.email ?? '',
    telefono: initialData?.telefono ?? '',
  }))
  const [form, setForm] = useState(inicial)
  const [tocados, setTocados] = useState({})
  const [confirmacion, setConfirmacion] = useState(null)
  const [errorGuardado, setErrorGuardado] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const enviando = useRef(false)

  const esEmpleado = initialData?.tipoPerfil === 'Empleado'
  const ocupado = submitting || guardando

  const campos = esEmpleado
    ? ['email', 'telefono']
    : ['email']

  const errores = Object.fromEntries(
    campos.map((campo) => [
      campo,
      campo === 'email' ? validarCampo('email', { email: form.email }) : validarTelefonoEmpleado(form.telefono),
    ])
  )

  const hayCambios =
    JSON.stringify(form) !== JSON.stringify(inicial)

  const hayCambiosValidos =
    JSON.stringify(normalizarDatos(form, esEmpleado)) !==
    JSON.stringify(
      normalizarDatos(inicial, esEmpleado)
    )

  const marcarCampo = (campo) => {
    setTocados((prev) => ({
      ...prev,
      [campo]: true,
    }))
  }

  const cambiarCampo = (campo) => (event) => {
    let valor = event.target.value

    if (campo === 'email') {
      valor = valor.replace(/\s/g, '').slice(0, EMAIL_MAX_LENGTH)
    }

    if (campo === 'telefono') {
      valor = valor.replace(/\D/g, '').slice(0, 10)
    }

    if (valor !== form[campo]) setErrorGuardado(prev => prev?.campo === campo ? null : prev)
    setForm((prev) => ({
      ...prev,
      [campo]: valor,
    }))
  }

  const manejarTab = campo => event => validarNavegacion(event, errores[campo], () => marcarCampo(campo))

  const propsCampo = (campo) => ({
    id: `perfil-${campo}`,
    name: campo,
    value: form[campo],
    onChange: cambiarCampo(campo),
    onBlur: () => marcarCampo(campo),
    onKeyDown: manejarTab(campo),
    error: Boolean((tocados[campo] && errores[campo]) || errorGuardado?.campo === campo),
    helperText: errorGuardado?.campo === campo ? errorGuardado.message : tocados[campo] ? errores[campo] : '',
    disabled: ocupado,
    fullWidth: true,
    required: true,
    size: 'small',
    sx: inputSx,
  })

  const validarFormulario = () => {
    setTocados(
      Object.fromEntries(
        campos.map((campo) => [campo, true])
      )
    )

    const primerError = campos.find(
      (campo) => errores[campo]
    )

    if (primerError) {
      onError?.()

      requestAnimationFrame(() => {
        document
          .getElementById(`perfil-${primerError}`)
          ?.focus()
      })

      return false
    }

    return true
  }

  const guardar = async () => {
    if (
      ocupado ||
      enviando.current ||
      !hayCambiosValidos
    ) {
      return
    }

    if (!validarFormulario()) return

    setErrorGuardado(null)
    enviando.current = true
    setGuardando(true)
    setConfirmacion(null)

    try {
      await onSubmit(
        normalizarDatos(form, esEmpleado)
      )
    } catch (error) {
      if (error instanceof ErrorUsuario && error.campo) {
        setErrorGuardado(error)
        onError?.()
      } else {
        onError?.(error instanceof ErrorUsuario ? error.message : 'No se pudo actualizar el perfil.')
      }
    } finally {
      enviando.current = false
      setGuardando(false)
    }
  }

  const manejarSubmit = (event) => {
    event.preventDefault()

    if (ocupado || !hayCambiosValidos) return
    if (!validarFormulario()) return

    setConfirmacion('guardar')
  }

  const cancelar = () => {
    if (ocupado) return

    if (hayCambios) {
      setConfirmacion('salir')
    } else {
      onClose()
    }
  }

  const restaurar = () => {
    setForm({ ...inicial })
    setErrorGuardado(null)
    setTocados({})
    setConfirmacion(null)
  }

  const confirmarAccion = () => {
    if (ocupado) return

    if (confirmacion === 'guardar') {
      guardar()
      return
    }

    if (confirmacion === 'restaurar') {
      restaurar()
      return
    }

    if (confirmacion === 'salir') {
      setConfirmacion(null)
      onClose()
    }
  }

  const esGuardar = confirmacion === 'guardar'
  const esRestaurar = confirmacion === 'restaurar'

  const tituloConfirmacion = esGuardar
    ? '¿Guardar los cambios?'
    : esRestaurar
      ? '¿Restaurar los datos?'
      : '¿Salir sin guardar?'

  const descripcionConfirmacion = esGuardar
    ? (normalizarEmail(form.email) !== normalizarEmail(inicial.email)
      ? AVISO_EDICION + ' El nuevo correo se usará para iniciar sesión. Su verificación queda pendiente.'
      : AVISO_EDICION)
    : esRestaurar
      ? 'Se recuperarán los datos originales del formulario.'
      : 'Los cambios realizados se perderán.'

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown') cancelar()
        }}
        fullWidth
        maxWidth="xs"
        aria-labelledby="editar-perfil-titulo"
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
                <Pencil size={20} />
              </Box>

              <Box>
                <Typography
                  id="editar-perfil-titulo"
                  sx={{ fontSize: 17, fontWeight: 700 }}
                >
                  Editar perfil
                </Typography>

                <Typography
                  variant="body2"
                  color="text.secondary"
                >
                  Actualiza tus datos de contacto.
                </Typography>
              </Box>
            </Stack>
          </DialogTitle>

          <Divider />

          <DialogContent sx={{ py: 2.5 }}>
            <Stack spacing={2}>
              <Campo
                label="Correo electrónico"
                id="perfil-email"
              >
                <TextField
                  {...propsCampo('email')}
                  type="email"
                  placeholder="usuario@correo.com"
                  autoComplete="email"
                  slotProps={{
                    htmlInput: {
                      maxLength: 120,
                    },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Mail size={17} />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Campo>

              {esEmpleado && (
                <Campo
                  label="Teléfono"
                  id="perfil-telefono"
                >
                  <TextField
                    {...propsCampo('telefono')}
                    type="tel"
                    placeholder="Ej. 3001234567"
                    autoComplete="tel"
                    slotProps={{
                      htmlInput: {
                        inputMode: 'numeric',
                        maxLength: 10,
                      },
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Phone size={17} />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </Campo>
              )}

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
              onClick={() => setConfirmacion('restaurar')}
              sx={{ mr: 'auto' }}
            >
              Restaurar
            </Button>

            <Button
              color="inherit"
              onClick={cancelar}
              disabled={ocupado}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={ocupado || !hayCambiosValidos}
              startIcon={
                ocupado
                  ? <CircularProgress size={15} color="inherit" />
                  : <Pencil size={15} />
              }
            >
              {ocupado ? 'Guardando...' : 'Guardar cambios'}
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
          cancelText={esGuardar ? 'Seguir editando' : 'Cancelar'}
          variant={esGuardar ? 'save' : esRestaurar ? 'restore' : 'discard'}
          confirmText={esGuardar ? 'Guardar cambios' : esRestaurar ? 'Restaurar' : 'Salir sin guardar'}
          primaryAction={esGuardar ? 'confirm' : 'cancel'}
          loading={ocupado}
        />
      </Box>
    </>
  )
}