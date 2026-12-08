import { errorEntradaDocumento, errorEntradaNombre, maximoDocumento, MAX_NOMBRE_COMPLETO, restringirPegado } from '../../auth/utils/authValidations'
import { AVISO_EDICION } from '@shared/components/textosConfirmacion'
import { validarNavegacion } from '../../../shared/utils/validarNavegacion.js'
import { useRef, useState } from 'react'
import {
  Box, Button, CircularProgress, Dialog, DialogTitle,
  DialogContent, DialogActions, Divider, MenuItem,
  Stack, TextField, Typography,
} from '@mui/material'

import {
  UserPlus, Pencil,
} from 'lucide-react'

import ConfirmDialog from '@shared/components/ConfirmDialog'
import { ErrorCliente, TIPOS_DOCUMENTO, erroresCliente, esClienteGenerico, normalizarDatosCliente as normalizarDatos } from '../services/clientesService'

const EMPTY_FORM = {
  nombre: '',
  tipoDocumento: 'CC',
  documento: '',
}

const CAMPOS = Object.keys(EMPTY_FORM)

const inputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    bgcolor: 'background.alt',
    minHeight: 40,
    boxShadow: 'none',

    '& fieldset': {
      borderRadius: '8px',
      borderColor: 'divider',
    },
    '&:hover fieldset': {
      borderColor: 'text.secondary',
    },
    '&.Mui-focused fieldset': {
      borderColor: 'primary.main',
      borderWidth: 1,
    },
    '&.Mui-error fieldset': {
      borderColor: 'error.main',
    },
    '&.Mui-disabled fieldset': {
      borderColor: 'divider',
    },
  },

  '& .MuiInputBase-input': {
    borderRadius: '8px',
    bgcolor: 'transparent',
    border: 0,
    boxShadow: 'none',
  },

  '& input:-webkit-autofill': {
    WebkitBoxShadow: theme =>
      `0 0 0 100px ${theme.palette.background.alt} inset`,
    WebkitTextFillColor: theme =>
      theme.palette.text.primary,
  },

  '& .MuiFormHelperText-root': {
    mx: 0.5,
    mt: 0.5,
    fontSize: 11,
  },
}

// Normalización consistente con el servicio.
function Encabezado({
  icon: Icon,
  titulo,
  descripcion,
  color = 'primary.main',
}) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <Box sx={{
        width: 40,
        height: 40,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        borderRadius: 2,
        bgcolor: 'action.hover',
        color,
      }}>
        <Icon size={22} />
      </Box>

      <Box>
        <Typography sx={{ fontSize: 17, fontWeight: 700 }}>
          {titulo}
        </Typography>

        {descripcion && (
          <Typography variant="body2">
            {descripcion}
          </Typography>
        )}
      </Box>
    </Stack>
  )
}

function Campo({ nombre, etiqueta, children }) {
  return (
    <Box data-campo={nombre} sx={{ minWidth: 0 }}>
      <Typography
        id={`cliente-${nombre}-label`}
        component="div"
        sx={{ fontSize: 12, fontWeight: 600, mb: 0.5 }}
      >
        {etiqueta}

        <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>
          *
        </Box>
      </Typography>

      {children}
    </Box>
  )
}

function FormularioCliente({
  open,
  mode,
  initialData,
  onClose,
  onSubmit,
  onError,
  submitting = false,
}) {
  const esCreacion = mode === 'create'
  const protegido = !esCreacion && esClienteGenerico(initialData)

  const [inicial] = useState(() =>
    initialData
      ? {
          nombre: initialData.nombre ?? '',
          tipoDocumento: initialData.tipoDocumento ?? EMPTY_FORM.tipoDocumento,
          documento: initialData.documento ?? '',
        }
      : { ...EMPTY_FORM }
  )
  const [form, setForm] = useState(inicial)
  const [touched, setTouched] = useState({})
  const [confirmacion, setConfirmacion] = useState(null)
  const [erroresEntrada, setErroresEntrada] = useState({})
  const [errorGuardado, setErrorGuardado] = useState(null)

  const enviando = useRef(false)
  const formularioRef = useRef(null)

  const errores = erroresCliente(normalizarDatos(form))
  const esPasaporte = form.tipoDocumento === 'PAS'
  const esNIT = form.tipoDocumento === 'NIT'

  const hayCambios =
    JSON.stringify(form) !== JSON.stringify(inicial)

  const hayCambiosValidos =
    JSON.stringify(normalizarDatos(form)) !==
    JSON.stringify(normalizarDatos(inicial))

  function cambiar(campo, valor) {
    if (valor !== form[campo]) setErrorGuardado(prev => prev?.campo === campo ? null : prev)
    setForm(prev => ({ ...prev, [campo]: valor }))
  }

  function marcar(campo) {
    setTouched(prev => ({ ...prev, [campo]: true }))
  }

  function registrarErrorEntrada(campo, error) {
    marcar(campo)
    setErroresEntrada(prev => ({ ...prev, [campo]: error }))
  }

  function controlarPegado(campo, validar) {
    return event => restringirPegado(event, validar, error => registrarErrorEntrada(campo, error))
  }

  function cambiarNombre(event) {
    const valor = event.target.value
    const error = errorEntradaNombre(valor, esNIT)
    registrarErrorEntrada('nombre', error)
    if (!error) cambiar('nombre', valor)
  }

  function cambiarDocumento(event) {
    const valor = event.target.value
    const error = errorEntradaDocumento(valor, form.tipoDocumento)
    registrarErrorEntrada('documento', error)
    if (!error) cambiar('documento', valor.toUpperCase())
  }

  function cambiarTipoDocumento(event) {
    const tipoDocumento = event.target.value
    setErroresEntrada(prev => ({ ...prev, documento: '' }))
    setErrorGuardado(prev => ['tipoDocumento', 'documento'].includes(prev?.campo) ? null : prev)

    setForm(prev => ({
      ...prev,
      tipoDocumento,
      documento: errorEntradaDocumento(prev.documento, tipoDocumento) ? '' : prev.documento,
    }))

    marcar('tipoDocumento')

    if (form.documento) marcar('documento')
  }

  function validarTab(event, campo) {
    validarNavegacion(event, erroresEntrada[campo] || errores[campo], () => marcar(campo))
  }

  function propsCampo(campo) {
    const mensaje = (errorGuardado?.campo === campo && errorGuardado.message) || erroresEntrada[campo] || (touched[campo] ? errores[campo] : '')

    return {
      name: campo,
      fullWidth: true,
      required: true,
      size: 'small',
      disabled: protegido || submitting,
      error: Boolean(mensaje),
      helperText: mensaje,
      onBlur: () => marcar(campo),
      onKeyDown: event => validarTab(event, campo),
      sx: inputSx,
    }
  }

  function validarFormulario() {
    setTouched(Object.fromEntries(CAMPOS.map(campo => [campo, true])))

    const primerError = CAMPOS.find(campo => erroresEntrada[campo] || errores[campo])

    if (!primerError) return true

    onError?.()

    requestAnimationFrame(() => {
      formularioRef.current
        ?.querySelector(`[data-campo="${primerError}"]`)
        ?.querySelector('[role="combobox"], input:not([type="hidden"])')
        ?.focus()
    })

    return false
  }

  async function guardar() {
    if (protegido || submitting || enviando.current) return
    if (!esCreacion && !hayCambiosValidos) return
    if (!validarFormulario()) return

    setErrorGuardado(null)
    setErroresEntrada({})
    enviando.current = true
    setConfirmacion(null)

    try {
      await onSubmit(normalizarDatos(form))
    } catch (error) {
      if (error instanceof ErrorCliente && error.campo) {
        setErrorGuardado(error)
        onError?.()
      } else {
        onError?.(error instanceof ErrorCliente ? error.message : 'No se pudo guardar el cliente.')
      }
    } finally {
      enviando.current = false
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (protegido || submitting || enviando.current) return
    if (!esCreacion && !hayCambiosValidos) return
    if (!validarFormulario()) return

    if (esCreacion) guardar()
    else setConfirmacion('guardar')
  }

  function cancelar() {
    if (submitting || enviando.current) return

    if (hayCambios) setConfirmacion('salir')
    else onClose?.()
  }

  function confirmarAccion() {
    const accion = confirmacion
    setConfirmacion(null)

    if (accion === 'salir') {
      onClose?.()
    } else if (accion === 'restaurar') {
      setForm({ ...inicial })
      setErrorGuardado(null)
      setErroresEntrada({})
      setTouched({})
    } else if (accion === 'guardar') {
      guardar()
    }
  }

  const textos = {
    salir: {
      titulo: '¿Deseas abandonar el formulario?',
      mensaje: 'Perderás los cambios que no hayas guardado.',
      boton: 'Salir del formulario',
    },
    restaurar: {
      titulo: esCreacion
        ? '¿Limpiar formulario?'
        : '¿Restaurar los datos?',
      mensaje: esCreacion
        ? 'Se eliminarán los datos ingresados.'
        : 'Se recuperarán los valores originales del cliente.',
      boton: esCreacion ? 'Limpiar' : 'Restaurar',
    },
    guardar: {
      titulo: '¿Guardar los cambios?',
      mensaje: esCreacion ? 'Estás a punto de registrar este cliente.' : AVISO_EDICION,
      boton: 'Guardar cambios',
    },
  }

  const texto = textos[confirmacion]
  const esAdvertencia = confirmacion !== 'guardar'

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown' && !confirmacion) cancelar()
        }}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}
      >
        <Box
          component="form"
          ref={formularioRef}
          onSubmit={handleSubmit}
          noValidate
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <DialogTitle>
            <Encabezado
              icon={esCreacion ? UserPlus : Pencil}
              titulo={esCreacion ? 'Registrar cliente' : 'Editar cliente'}
              descripcion={esCreacion
                ? 'Completa la información del cliente.'
                : 'Actualiza la información del cliente.'}
            />
          </DialogTitle>

          <Divider />

          <DialogContent sx={{ py: 2 }}>
            <Stack spacing={1.5}>
              <Typography variant="overline">
                {protegido ? 'Cliente genérico NN · Registro protegido' : 'Información del cliente'}
              </Typography>

              <Campo nombre="nombre" etiqueta={esNIT ? 'Nombre o razón social' : 'Nombre completo'}>
                <TextField
                  {...propsCampo('nombre')}
                  placeholder={esNIT ? 'Nombre o razón social' : 'Nombre del cliente'}
                  value={form.nombre}
                  onChange={cambiarNombre}
                  slotProps={{
                    htmlInput: {
                      maxLength: MAX_NOMBRE_COMPLETO,
                      onPaste: controlarPegado('nombre', valor => errorEntradaNombre(valor, esNIT)),
                      'aria-labelledby': 'cliente-nombre-label',
                    },
                  }}
                />
              </Campo>

              <Box sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 1.5,
              }}>
                <Campo nombre="tipoDocumento" etiqueta="Tipo de documento">
                  <TextField
                    {...propsCampo('tipoDocumento')}
                    select
                    value={form.tipoDocumento}
                    onChange={cambiarTipoDocumento}
                    slotProps={{
                      select: {
                        SelectDisplayProps: {
                          'aria-labelledby': 'cliente-tipoDocumento-label',
                          'aria-required': true,
                        },
                      },
                    }}
                  >
                    {(protegido ? ['NN'] : TIPOS_DOCUMENTO).map(tipo => (
                      <MenuItem key={tipo} value={tipo}>
                        {tipo}
                      </MenuItem>
                    ))}
                  </TextField>
                </Campo>

                <Campo nombre="documento" etiqueta="Número de documento">
                  <TextField
                    {...propsCampo('documento')}
                    placeholder="Número de documento"
                    value={form.documento}
                    onChange={cambiarDocumento}
                    slotProps={{
                      htmlInput: {
                        inputMode: esPasaporte || esNIT ? 'text' : 'numeric',
                        maxLength: maximoDocumento(form.tipoDocumento),
                        onPaste: controlarPegado('documento', valor => errorEntradaDocumento(valor, form.tipoDocumento)),
                        'aria-labelledby': 'cliente-documento-label',
                      },
                    }}
                  />
                </Campo>
              </Box>
            </Stack>
          </DialogContent>

          <Divider />

          <DialogActions sx={{ px: 2.5, py: 1.5, flexWrap: 'wrap', gap: 1 }}>
            <Button
              color="inherit"
              disabled={submitting || !hayCambios}
              onClick={() => setConfirmacion('restaurar')}
              sx={{ mr: 'auto' }}
            >
              {esCreacion ? 'Limpiar' : 'Restaurar'}
            </Button>

            <Button
              variant="outlined"
              color="inherit"
              onClick={cancelar}
              disabled={submitting}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={protegido || submitting || (!esCreacion && !hayCambiosValidos)}
              startIcon={submitting
                ? <CircularProgress size={16} color="inherit" />
                : undefined}
            >
              {submitting
                ? 'Guardando...'
                : esCreacion
                  ? 'Registrar cliente'
                  : 'Guardar cambios'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Box onKeyDown={event => {
        if (event.key === 'Escape' && confirmacion && !submitting) {
          event.stopPropagation()
          setConfirmacion(null)
        }
      }}>
        <ConfirmDialog
          open={Boolean(confirmacion)}
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarAccion}
          title={texto?.titulo}
          description={texto?.mensaje}
          confirmText={texto?.boton}
          cancelText={esAdvertencia ? 'Permanecer aquí' : confirmacion === 'guardar' ? 'Seguir editando' : 'Cancelar'}
          variant={confirmacion === 'salir' ? 'discard' : confirmacion === 'guardar' ? 'save' : esCreacion ? 'clear' : 'restore'}
          primaryAction={esAdvertencia ? 'cancel' : 'confirm'}
          loading={submitting}
        />
      </Box>
    </>
  )
}

// Cada vez que se abre, el formulario se monta de nuevo y arranca con los datos recibidos
// (así no hace falta un efecto que reinicie el estado).
export default function ClienteFormDialog(props) {
  const [abiertoAntes, setAbiertoAntes] = useState(props.open)
  const [apertura, setApertura] = useState(0)
  if (props.open !== abiertoAntes) {
    setAbiertoAntes(props.open)
    if (props.open) setApertura((n) => n + 1)
  }
  return <FormularioCliente key={apertura} {...props} />
}
