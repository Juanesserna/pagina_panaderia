import { errorEntradaDocumento, errorEntradaNombre, maximoDocumento, MAX_NOMBRE_COMPLETO, restringirPegado } from '../../auth/utils/authValidations'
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
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material'

import {
  UserPlus,
  Pencil,
} from 'lucide-react'

import ConfirmDialog from '@shared/components/ConfirmDialog'
import { ErrorEmpleado, TIPOS_DOCUMENTO, erroresEmpleado, normalizarDatosEmpleado as normalizarDatos } from '../services/empleadosService'

const EMPTY_FORM = {
  nombre: '',
  tipoDocumento: 'CC',
  documento: '',
  telefono: '',
}

const CAMPOS = Object.keys(EMPTY_FORM)

const inputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    bgcolor: 'background.alt',
    minHeight: 40,

    '& fieldset': {
      borderColor: 'divider',
      borderRadius: '8px',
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

  '& .MuiOutlinedInput-input': {
    background: 'transparent',
    boxShadow: 'none',
    border: 0,
  },

  '& input:-webkit-autofill': {
    WebkitBoxShadow: theme =>
      `0 0 0 100px ${theme.palette.background.alt} inset`,
    WebkitTextFillColor: theme =>
      theme.palette.text.primary,
  },

  '& .MuiFormHelperText-root': {
    fontSize: 11,
    mx: 0.5,
  },
}

// Obtener únicamente los datos editables.
function obtenerDatosEmpleado(empleado) {
  return Object.fromEntries(
    CAMPOS.map(campo => [
      campo,
      empleado?.[campo] ?? EMPTY_FORM[campo],
    ])
  )
}

function Campo({ label, id, children }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        component="label"
        htmlFor={id}
        sx={{
          display: 'block',
          fontSize: 11,
          fontWeight: 600,
          color: 'text.secondary',
          mb: 0.5,
        }}
      >
        {label}{' '}
        <Box component="span" sx={{ color: 'error.main' }}>
          *
        </Box>
      </Typography>

      {children}
    </Box>
  )
}

function FormularioEmpleado({
  open,
  empleado = null,
  submitting = false,
  onSubmit,
  onCancel,
  onError,
}) {
  const [inicial] = useState(() => obtenerDatosEmpleado(empleado))
  const [form, setForm] = useState(inicial)
  const [touched, setTouched] = useState({})
  const [erroresEntrada, setErroresEntrada] = useState({})
  const [errorGuardado, setErrorGuardado] = useState(null)
  const [confirmacion, setConfirmacion] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const formulario = useRef(null)
  const enviando = useRef(false)

  const esEdicion = Boolean(empleado)
  const ocupado = submitting || guardando

  const dirty =
    JSON.stringify(form) !== JSON.stringify(inicial)

  const cambiosValidos =
    JSON.stringify(normalizarDatos(form)) !==
    JSON.stringify(normalizarDatos(inicial))

  const errores = erroresEmpleado(normalizarDatos(form), empleado)

  function marcarTocado(campo) {
    setTouched(prev => ({ ...prev, [campo]: true }))
  }

  function registrarErrorEntrada(campo, error) {
    marcarTocado(campo)
    setErroresEntrada(prev => ({ ...prev, [campo]: error }))
  }

  function controlarPegado(campo, validar) {
    return event => restringirPegado(event, validar, error => registrarErrorEntrada(campo, error))
  }

  function cambiarCampo(campo, valor) {
    if (campo === 'nombre' || campo === 'documento') {
      const error = campo === 'nombre'
        ? errorEntradaNombre(valor)
        : errorEntradaDocumento(valor, form.tipoDocumento)
      registrarErrorEntrada(campo, error)
      if (error) return
    }

    setErrorGuardado(prev => prev?.campo === campo || (campo === 'tipoDocumento' && prev?.campo === 'documento') ? null : prev)

    if (campo === 'tipoDocumento') {
      setErroresEntrada(prev => ({ ...prev, documento: '' }))
      setForm(prev => ({
        ...prev,
        tipoDocumento: valor,
        documento: valor === 'PAS'
          ? empleado.documento
          : errorEntradaDocumento(prev.documento, valor) ? '' : prev.documento,
      }))
      marcarTocado(campo)
      return
    }

    const limpio = campo === 'telefono'
      ? valor.replace(/\D/g, '').slice(0, 10)
      : campo === 'documento' ? valor.toUpperCase() : valor
    marcarTocado(campo)
    setForm(prev => ({ ...prev, [campo]: limpio }))
  }

  function manejarTab(campo, event) {
    validarNavegacion(event, erroresEntrada[campo] || errores[campo], () => marcarTocado(campo))
  }

  function propsCampo(campo) {
    const mensaje = (errorGuardado?.campo === campo && errorGuardado.message) || erroresEntrada[campo] || (touched[campo] ? errores[campo] : '')
    return {
      id: `empleado-${campo}`,
      name: campo,
      fullWidth: true,
      size: 'small',
      required: true,
      disabled: ocupado,
      value: form[campo],
      error: Boolean(mensaje),
      helperText: mensaje,
      onChange: e => cambiarCampo(campo, e.target.value),
      onBlur: () => marcarTocado(campo),
      onKeyDown: e => manejarTab(campo, e),
      sx: inputSx,
    }
  }

  function validarFormulario() {
    setTouched(
      Object.fromEntries(CAMPOS.map(campo => [campo, true]))
    )

    const primerError = CAMPOS.find(campo => erroresEntrada[campo] || errores[campo])

    if (!primerError) return true

    onError?.()

    requestAnimationFrame(() => {
      const elemento = formulario.current?.querySelector(
        `#empleado-${primerError}`
      )

      elemento?.focus()
    })

    return false
  }

  async function guardar() {
    if (ocupado || enviando.current) return
    if (!validarFormulario()) return
    if (esEdicion && !cambiosValidos) return

    setErrorGuardado(null)
    setErroresEntrada({})
    enviando.current = true
    setGuardando(true)

    try {
      await onSubmit(normalizarDatos(form))
    } catch (error) {
      if (error instanceof ErrorEmpleado && error.campo) {
        setErrorGuardado(error)
        onError?.()
      } else {
        onError?.(error instanceof ErrorEmpleado ? error.message : 'No se pudo guardar el empleado.')
      }
    } finally {
      enviando.current = false
      setGuardando(false)
    }
  }

  function manejarSubmit(event) {
    event.preventDefault()

    if (ocupado || enviando.current) return
    if (!validarFormulario()) return

    if (esEdicion) {
      if (cambiosValidos) {
        setConfirmacion('guardar')
      }
      return
    }

    guardar()
  }

  function cancelar() {
    if (ocupado || enviando.current) return

    if (dirty) {
      setConfirmacion('salir')
    } else {
      onCancel()
    }
  }

  function restaurar() {
    setForm({ ...inicial })
    setErrorGuardado(null)
    setErroresEntrada({})
    setTouched({})
  }

  function confirmarAccion() {
    const accion = confirmacion
    setConfirmacion(null)

    if (accion === 'salir') onCancel()
    if (accion === 'restaurar') restaurar()
    if (accion === 'guardar') guardar()
  }

  const confirmaciones = {
    salir: {
      titulo: '¿Deseas salir del formulario?',
      mensaje: 'Los cambios realizados no se guardarán.',
      boton: 'Salir sin guardar',
      color: 'warning',
    },
    restaurar: {
      titulo: esEdicion
        ? '¿Restaurar los datos originales?'
        : '¿Limpiar el formulario?',
      mensaje: 'Se descartarán los cambios realizados.',
      boton: esEdicion ? 'Restaurar' : 'Limpiar',
      color: 'warning',
    },
    guardar: {
      titulo: '¿Guardar los cambios?',
      mensaje: !esEdicion ? 'Estás a punto de registrar este empleado.' : AVISO_EDICION,
      boton: 'Guardar cambios',
      color: 'primary',
    },
  }

  const actual = confirmaciones[confirmacion]
  const Icono = esEdicion ? Pencil : UserPlus

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown') cancelar()
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="empleado-form-title"
        slotProps={{
          paper: { sx: { borderRadius: 3 } },
        }}
      >
        <Box
          component="form"
          ref={formulario}
          onSubmit={manejarSubmit}
          noValidate
        >
          <DialogTitle>
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'center' }}
            >
              <Box sx={{
                width: 40,
                height: 40,
                borderRadius: '8px',
                bgcolor: 'action.hover',
                color: 'primary.main',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}>
                <Icono size={21} />
              </Box>

              <Box>
                <Typography
                  id="empleado-form-title"
                  sx={{ fontSize: 17, fontWeight: 700 }}
                >
                  {esEdicion ? 'Editar empleado' : 'Registrar empleado'}
                </Typography>

                <Typography variant="body2" color="text.secondary">
                  Completa la información personal y laboral.
                </Typography>
              </Box>
            </Stack>
          </DialogTitle>

          <Divider />

          <DialogContent sx={{ py: 2 }}>
            <Stack spacing={1.8}>
              <Campo
                label="Nombre completo"
                id="empleado-nombre"
              >
                <TextField
                  {...propsCampo('nombre')}
                  placeholder="Ej. Carlos Andrés Gómez"
                  slotProps={{
                    htmlInput: { maxLength: MAX_NOMBRE_COMPLETO, onPaste: controlarPegado('nombre', errorEntradaNombre) },
                  }}
                />
              </Campo>

              <Box sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: '1fr 1fr',
                },
                gap: 1.5,
              }}>
                <Campo
                  label="Tipo de documento"
                  id="empleado-tipoDocumento"
                >
                  <TextField
                    {...propsCampo('tipoDocumento')}
                    select
                  >
                    {(empleado?.tipoDocumento === 'PAS' ? [...TIPOS_DOCUMENTO, 'PAS'] : TIPOS_DOCUMENTO).map(tipo => (
                      <MenuItem key={tipo} value={tipo}>
                        {tipo}
                      </MenuItem>
                    ))}
                  </TextField>
                </Campo>

                <Campo
                  label="Número de documento"
                  id="empleado-documento"
                >
                  <TextField
                    {...propsCampo('documento')}
                    disabled={ocupado || form.tipoDocumento === 'PAS'}
                    placeholder="Ingresa el documento"
                    slotProps={{
                      htmlInput: {
                        inputMode: form.tipoDocumento === 'PAS' ? 'text' : 'numeric',
                        maxLength: maximoDocumento(form.tipoDocumento),
                        onPaste: controlarPegado('documento', valor => errorEntradaDocumento(valor, form.tipoDocumento)),
                      },
                    }}
                  />
                </Campo>
              </Box>

              <Campo
                label="Teléfono celular"
                id="empleado-telefono"
              >
                <TextField
                  {...propsCampo('telefono')}
                  placeholder="Ej. 3001234567"
                  slotProps={{
                    htmlInput: {
                      maxLength: 10,
                      inputMode: 'numeric',
                    },
                  }}
                />
              </Campo>

              {esEdicion && <Typography variant="caption" color="text.secondary">ID #{empleado.id}</Typography>}
            </Stack>
          </DialogContent>

          <Divider />

          <DialogActions sx={{ px: 2.5, py: 1.5 }}>
            <Button
              color="inherit"
              disabled={ocupado || !dirty}
              onClick={() => setConfirmacion('restaurar')}
              sx={{ mr: 'auto' }}
            >
              {esEdicion ? 'Restaurar' : 'Limpiar'}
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
              disabled={
                ocupado || (esEdicion && !cambiosValidos)
              }
              startIcon={
                ocupado
                  ? <CircularProgress size={15} color="inherit" />
                  : null
              }
            >
              {ocupado
                ? 'Guardando...'
                : esEdicion
                  ? 'Guardar cambios'
                  : 'Registrar empleado'}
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
          open={open && Boolean(confirmacion)}
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarAccion}
          title={actual?.titulo}
          description={actual?.mensaje}
          cancelText={confirmacion === 'guardar' ? 'Seguir editando' : 'Cancelar'}
          confirmText={actual?.boton}
          variant={confirmacion === 'salir' ? 'discard' : confirmacion === 'guardar' ? 'save' : esEdicion ? 'restore' : 'clear'}
          primaryAction={confirmacion === 'guardar' ? 'confirm' : 'cancel'}
          loading={ocupado}
        />
      </Box>
    </>
  )
}

// Cada vez que se abre, el formulario se monta de nuevo y arranca con los datos recibidos
// (así no hace falta un efecto que reinicie el estado).
export default function EmpleadoFormDialog(props) {
  const [abiertoAntes, setAbiertoAntes] = useState(props.open)
  const [apertura, setApertura] = useState(0)
  if (props.open !== abiertoAntes) {
    setAbiertoAntes(props.open)
    if (props.open) setApertura((n) => n + 1)
  }
  return <FormularioEmpleado key={apertura} {...props} />
}
