import { AVISO_EDICION } from '@shared/components/textosConfirmacion'
import { validarNavegacion } from '../../../shared/utils/validarNavegacion.js'
import { useEffect, useRef, useState } from 'react'
import {
  Autocomplete, Box, Button,
  CircularProgress, Dialog, DialogTitle,
  DialogContent, DialogActions, Divider,
  MenuItem, Stack, TextField, Typography,
} from '@mui/material'

import {
  UserPlus, Pencil,
} from 'lucide-react'

import {
  esRolCompatible, esUnicoGerente, esCuentaSesion,
  fetchPerfilesDisponibles,
  ErrorUsuario, normalizarEmail, validarEmailUsuario,
} from '../services/usuariosService'

import ConfirmDialog from '@shared/components/ConfirmDialog'
import UsuariosAlert from './UsuariosAlert'
import { EMAIL_MAX_LENGTH } from '../../auth/utils/authValidations'
import { fetchRoles } from '../../roles/services/rolesService'

const EMPTY_FORM = {
  tipoPerfil: '',
  idPerfil: '',
  email: '',
  id_rol: '',
}

const TIPOS_PERFIL = ['Cliente', 'Empleado']
const CAMPOS = Object.keys(EMPTY_FORM)
const PERFILES_VACIOS = { clientes: [], empleados: [] }

const inputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px', fontSize: 13, minHeight: 40,
    border: 0, boxShadow: 'none', overflow: 'hidden',
    '& .MuiOutlinedInput-notchedOutline': {
      borderRadius: '8px', borderColor: 'divider', borderWidth: 1,
    },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
      borderColor: 'primary.main', borderWidth: 1,
    },
    '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: 'error.main' },
    '&.Mui-disabled .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
    '& .MuiInputBase-input.Mui-disabled': {
      WebkitTextFillColor: 'unset',
      color: 'text.secondary',
    },
    '& .MuiInputBase-input': {
      border: '0 !important', borderRadius: '0 !important',
      backgroundColor: 'transparent', boxShadow: 'none',
    },
    '& input:-webkit-autofill': {
      WebkitBoxShadow: '0 0 0 1000px transparent inset',
      WebkitTextFillColor: 'currentColor',
      transition: 'background-color 9999s ease-out',
    },
  },
  '& .MuiFormHelperText-root': { mx: 0.5, mt: 0.5, fontSize: 11 },
}

const filaSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.25,
}

function obtenerValores(usuario) {
  return {
    ...EMPTY_FORM,
    tipoPerfil: usuario?.tipoPerfil ?? '',
    idPerfil: String(usuario?.id_cliente ?? usuario?.id_empleado ?? ''),
    email: usuario?.email ?? '',
    id_rol: String(usuario?.id_rol ?? ''),
  }
}

function snapshot(form) {
  return JSON.stringify({
    ...form,
    email: normalizarEmail(form.email),
  })
}

// Componentes visuales reutilizables.
function Encabezado({ icon: Icon, titulo, descripcion }) {
  return (
    <Stack component="span" direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Box component="span" sx={{
        width: 36, height: 36, flexShrink: 0,
        display: 'grid', placeItems: 'center',
        borderRadius: 2, bgcolor: 'action.hover', color: 'primary.main',
      }}>
        <Icon size={19} aria-hidden="true" />
      </Box>
      <Box component="span" sx={{ display: 'grid', gap: 0.25 }}>
        <Typography component="span" variant="body1">
          {titulo}
        </Typography>
        {descripcion && (
          <Typography component="span" variant="caption" color="text.secondary">
            {descripcion}
          </Typography>
        )}
      </Box>
    </Stack>
  )
}

function Seccion({ children }) {
  return (
    <Typography component="h3" variant="body2">
      {children}
    </Typography>
  )
}

function Campo({ nombre, etiqueta, children }) {
  return (
    <Box data-campo={nombre} sx={{ minWidth: 0 }}>
      <Typography
        id={`usuario-${nombre}-label`}
        component="div"
        sx={{ fontSize: 12, fontWeight: 600, mb: 0.7 }}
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

function Selector({ opciones, placeholder, ...props }) {
  return (
    <TextField
      select
      fullWidth
      size="small"
      sx={inputSx}
      {...props}
      slotProps={{
        select: {
          displayEmpty: true,
          SelectDisplayProps: {
            'aria-labelledby': `usuario-${props.name}-label`,
            'aria-required': true,
          },
          renderValue: (valor) =>
            opciones.find((opcion) => opcion.value === valor)?.label ||
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {placeholder}
            </Box>,
        },
      }}
    >
      {opciones.map(({ value, label, disabled }) => (
        <MenuItem key={value} value={value} disabled={disabled}>
          {label}
        </MenuItem>
      ))}
    </TextField>
  )
}

export default function UsuarioFormDialog({
  open, mode, initialData, onClose,
  onSubmit, onError, submitting = false,
}) {
  const esCreacion = mode === 'create'

  const [form, setForm] = useState(EMPTY_FORM)
  const [touched, setTouched] = useState({})
  const [confirmacion, setConfirmacion] = useState(null)
  const [errorGuardado, setErrorGuardado] = useState(null)
  const [inicial, setInicial] = useState(EMPTY_FORM)
  // Roles y perfiles leídos para esta apertura del formulario
  const [carga, setCarga] = useState({ apertura: null, roles: [], perfiles: PERFILES_VACIOS, error: '' })

  const enviando = useRef(false)
  const formularioRef = useRef(null)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  // Al abrir (o cambiar de cuenta) el formulario arranca con los datos de la cuenta
  const apertura = open ? (esCreacion ? 'nuevo' : initialData) : null
  const [aperturaAnterior, setAperturaAnterior] = useState(null)
  if (apertura !== aperturaAnterior) {
    setAperturaAnterior(apertura)
    if (open) {
      const valores = esCreacion ? { ...EMPTY_FORM, tipoPerfil: 'Empleado' } : obtenerValores(initialData)
      setInicial(valores)
      setForm(valores)
      setTouched({})
      setConfirmacion(null)
      setErrorGuardado(null)
    }
  }

  // Consulta roles y, al crear, los empleados sin cuenta
  useEffect(() => {
    if (!apertura) return
    let vigente = true
    Promise.all([
      fetchRoles(),
      esCreacion ? fetchPerfilesDisponibles() : Promise.resolve(PERFILES_VACIOS),
    ])
      .then(([roles, perfiles]) => {
        if (vigente) setCarga({ apertura, roles, perfiles, error: '' })
      })
      .catch(() => {
        if (!vigente) return
        const mensaje = 'No se pudieron cargar los roles y empleados.'
        setCarga({ apertura, roles: [], perfiles: PERFILES_VACIOS, error: mensaje })
        onErrorRef.current?.(mensaje)
      })
    return () => { vigente = false }
  }, [apertura, esCreacion])

  const cargando = carga.apertura !== apertura
  const roles = cargando ? [] : carga.roles
  const perfiles = cargando ? PERFILES_VACIOS : carga.perfiles
  const errorCarga = cargando ? '' : carga.error

  const ocupado = submitting || cargando
  const errorPerfil = esCreacion ? '' : initialData?.errorPerfil
  const deshabilitado = ocupado || Boolean(errorCarga || errorPerfil)
  const propia = !esCreacion && esCuentaSesion(initialData)
  const protegido = !esCreacion && Boolean(initialData) && (propia || esUnicoGerente(initialData))

  const perfilesDisponibles =
    form.tipoPerfil === 'Cliente' ? perfiles.clientes :
    form.tipoPerfil === 'Empleado' ? perfiles.empleados : []

  const perfilSeleccionado = esCreacion
    ? perfilesDisponibles.find(p => String(p.id) === form.idPerfil) ?? null
    : initialData?.cliente ?? initialData?.empleado ?? null

  const rolesDisponibles = roles.filter(rol =>
    esRolCompatible(rol.id, form.tipoPerfil) &&
    (rol.estado === 'Activo' ||
      (!esCreacion && rol.id === initialData?.id_rol))
  )

  const rolSeleccionado = rolesDisponibles.find(
    rol => String(rol.id) === form.id_rol
  )

  const rolInactivo = rolSeleccionado?.estado === 'Inactivo'
  const hayCambios = snapshot(form) !== snapshot(inicial)
  const email = normalizarEmail(form.email)

  // Validaciones centralizadas.
  const errores = {
    tipoPerfil: !TIPOS_PERFIL.includes(form.tipoPerfil)
      ? 'Selecciona un tipo de perfil.' : '',

    idPerfil: !perfilSeleccionado
      ? 'Selecciona un perfil válido.' : '',

    email: validarEmailUsuario(email, esCreacion ? null : initialData?.id),

    id_rol: !rolSeleccionado
      ? 'Selecciona un rol disponible.'
      : protegido && Number(form.id_rol) !== initialData?.id_rol
        ? (propia ? 'No puedes cambiar tu propio rol.' : 'No puedes cambiar el rol del único Gerente activo.') : '',

  }

  function cambiar(campo, valor) {
    const cambio = campo === 'email' ? normalizarEmail(valor) !== normalizarEmail(form.email) : valor !== form[campo]
    if (cambio) setErrorGuardado(prev => prev?.campo === campo ? null : prev)
    setForm(prev => ({ ...prev, [campo]: valor }))
  }

  function marcar(campo) {
    setTouched(prev => ({ ...prev, [campo]: true }))
  }

  function cambiarRol(id_rol) {
    setErrorGuardado(prev => prev?.campo === 'id_rol' ? null : prev)
    setForm(prev => ({ ...prev, id_rol }))
  }

  function validarTab(event, campo) {
    validarNavegacion(event, errores[campo], () => marcar(campo))
  }

  function propsCampo(campo) {
    const mensaje = (errorGuardado?.campo === campo && errorGuardado.message) || (touched[campo] ? errores[campo] : '')

    return {
      name: campo,
      error: Boolean(mensaje),
      helperText: mensaje,
      onBlur: () => marcar(campo),
      onKeyDown: event => validarTab(event, campo),
    }
  }

  function enfocarError() {
    requestAnimationFrame(() => {
      for (const campo of CAMPOS.filter(c => errores[c])) {
        const control = formularioRef.current
          ?.querySelector(`[data-campo="${campo}"]`)
          ?.querySelector(
            '[role="combobox"]:not([aria-disabled="true"]):not(:disabled), input:not(:disabled):not([type="hidden"])'
          )

        if (control) {
          control.focus()
          break
        }
      }
    })
  }

  function validarFormulario() {
    setTouched(Object.fromEntries(CAMPOS.map(c => [c, true])))

    if (Object.values(errores).some(Boolean)) {
      onError?.()
      enfocarError()
      return false
    }

    return true
  }

  async function guardar() {
    if (deshabilitado || enviando.current) return
    if (!validarFormulario()) return

    const datos = {
      email,
      id_rol: Number(form.id_rol),
      ...(esCreacion && {
        id_cliente: form.tipoPerfil === 'Cliente' ? Number(form.idPerfil) : null,
        id_empleado: form.tipoPerfil === 'Empleado' ? Number(form.idPerfil) : null,
      }),
    }

    setErrorGuardado(null)
    enviando.current = true
    setConfirmacion(null)

    try {
      await onSubmit(datos)
    } catch (error) {
      if (error instanceof ErrorUsuario && error.campo) {
        setErrorGuardado(error)
        onError?.()
      } else {
        onError?.(error instanceof ErrorUsuario ? error.message : 'No se pudo guardar el usuario.')
      }
    } finally {
      enviando.current = false
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (deshabilitado || enviando.current || (!esCreacion && !hayCambios)) return
    if (esCreacion) guardar()
    else if (validarFormulario()) setConfirmacion('guardar')
  }

  function cancelar() {
    if (submitting || enviando.current) return
    if (hayCambios) setConfirmacion('salir')
    else onClose()
  }

  function confirmarAccion() {
    const accion = confirmacion
    setConfirmacion(null)

    if (accion === 'salir') onClose()
    else if (accion === 'restaurar') {
      setForm({ ...inicial })
      setErrorGuardado(null)
      setTouched({})
    } else guardar()
  }

  const esAdvertencia = confirmacion !== 'guardar'

  const textos = {
    salir: {
      titulo: '¿Deseas abandonar el formulario?',
      mensaje: 'Perderás los cambios que no hayas guardado.',
      boton: 'Salir del formulario',
    },
    restaurar: {
      titulo: esCreacion ? '¿Limpiar formulario?' : '¿Restaurar los datos?',
      mensaje: esCreacion
        ? 'Se eliminarán los datos ingresados.'
        : 'Se recuperarán los valores originales de la cuenta.',
      boton: esCreacion ? 'Limpiar' : 'Restaurar',
    },
    guardar: {
      titulo: '¿Guardar los cambios?',
      mensaje: (
        <Box sx={{ textAlign: 'left', overflowWrap: 'anywhere' }}>
          {esCreacion ? 'Estás a punto de registrar esta cuenta.' : AVISO_EDICION}
          {!esCreacion && form.id_rol !== inicial.id_rol && (
            <Box sx={{ mt: 0.75 }}>El cambio de rol modificará los privilegios de acceso de esta cuenta.</Box>
          )}
          {!esCreacion && email !== normalizarEmail(inicial.email) && (
            <Box sx={{ mt: 0.75 }}>El nuevo correo se usará para iniciar sesión.</Box>
          )}
        </Box>
      ),
      boton: 'Guardar cambios',
    },
  }

  const textoConfirmacion = textos[confirmacion]

  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown' && !confirmacion) cancelar()
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="usuario-form-title"
        slotProps={{ paper: { sx: { borderRadius: 3, m: { xs: 1, sm: 2 }, maxHeight: '92dvh' } } }}
      >
        <Box
          ref={formularioRef}
          component="form"
          onSubmit={handleSubmit}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <DialogTitle id="usuario-form-title" sx={{ px: { xs: 1.5, sm: 2 }, py: 1, flexShrink: 0 }}>
            <Encabezado
              icon={esCreacion ? UserPlus : Pencil}
              titulo={esCreacion ? 'Nuevo usuario' : 'Editar usuario'}
              descripcion={esCreacion
                ? 'Crea la cuenta de un empleado y envíale su invitación.'
                : 'Actualiza la información de la cuenta.'}
            />
          </DialogTitle>
          <Divider />

          <DialogContent sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, minHeight: 0, overflowY: 'auto' }}>
            <Stack spacing={1.2}>
              {errorCarga && <UsuariosAlert severity="error">{errorCarga}</UsuariosAlert>}

              <Seccion>Información del perfil</Seccion>

              {esCreacion && (
                <>
                  <Box>
                    <Campo nombre="idPerfil" etiqueta="Empleado">
                      <Autocomplete
                        options={perfilesDisponibles}
                        value={perfilSeleccionado}
                        loading={cargando}
                        disabled={deshabilitado || !form.tipoPerfil}
                        getOptionLabel={p => `${p.nombre} — ${p.documento}`}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        onChange={(_, perfil) => {
                          cambiar('idPerfil', String(perfil?.id ?? ''))
                          marcar('idPerfil')
                        }}
                        noOptionsText="No hay perfiles disponibles"
                        loadingText="Cargando perfiles..."
                        renderInput={params => (
                          <TextField
                            {...params}
                            {...propsCampo('idPerfil')}
                            size="small"
                            required
                            placeholder="Buscar por nombre o documento"
                            sx={inputSx}
                          />
                        )}
                      />
                    </Campo>
                  </Box>
                  {perfilSeleccionado && (
                    <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                      {perfilSeleccionado.tipoDocumento} · {perfilSeleccionado.documento}
                    </Typography>
                  )}

                  {!cargando && form.tipoPerfil && !perfilesDisponibles.length && (
                    <UsuariosAlert severity="info">
                      No hay empleados activos sin cuenta. Regístralo primero en Empleados.
                    </UsuariosAlert>
                  )}
                  <Typography variant="caption" color="text.secondary">
                    Los clientes crean su cuenta desde la tienda. Al guardar, el empleado recibe un enlace para crear su contraseña.
                  </Typography>
                </>
              )}

              {!esCreacion && perfilSeleccionado && (
                <Box sx={{ bgcolor: 'action.hover', borderRadius: 1.5, px: 1.25, py: 0.75 }}>
                  <Typography variant="caption" color="text.secondary">Perfil asociado · Solo lectura</Typography>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{perfilSeleccionado.nombre}</Typography>
                  <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                    {form.tipoPerfil} · {perfilSeleccionado.tipoDocumento} · {perfilSeleccionado.documento}
                  </Typography>
                </Box>
              )}

              {!esCreacion && (errorPerfil || !perfilSeleccionado) && (
                <UsuariosAlert severity="warning">
                  {errorPerfil || 'Esta cuenta no tiene un perfil asociado válido.'}
                </UsuariosAlert>
              )}
              <Divider />
              <Seccion>Información de la cuenta</Seccion>
              <Campo nombre="email" etiqueta="Correo electrónico">
                <TextField
                  {...propsCampo('email')}
                  fullWidth
                  required
                  size="small"
                  type="email"
                  placeholder="usuario@alhorno.mx"
                  value={form.email}
                  disabled={deshabilitado}
                  onChange={e => cambiar('email', e.target.value)}
                  onBlur={() => {
                    cambiar('email', email)
                    marcar('email')
                  }}
                  slotProps={{
                    htmlInput: {
                      maxLength: EMAIL_MAX_LENGTH,
                      'aria-labelledby': 'usuario-email-label',
                    },
                  }}
                  sx={inputSx}
                />
              </Campo>
              <Box sx={filaSx}>
                <Campo nombre="id_rol" etiqueta="Rol asignado">
                  <Selector
                    {...propsCampo('id_rol')}
                    value={rolSeleccionado ? form.id_rol : ''}
                    placeholder="Seleccionar rol"
                    opciones={rolesDisponibles.map(rol => ({
                      value: String(rol.id),
                      label: rol.nombre + (rol.estado === 'Inactivo' ? ' (Inactivo)' : ''),
                    }))}
                    onChange={e => cambiarRol(e.target.value)}
                    disabled={deshabilitado || protegido || !perfilSeleccionado}
                  />
                </Campo>
              </Box>

              {protegido && (
                <UsuariosAlert severity="info">
                  {propia ? 'No puedes cambiar tu propio rol.' : 'El rol del único Gerente con acceso está protegido.'}
                </UsuariosAlert>
              )}

              {initialData?.bloqueoPerfil && (
                <UsuariosAlert severity="warning">{initialData.bloqueoPerfil}</UsuariosAlert>
              )}

              {rolInactivo && (
                <UsuariosAlert severity="warning">
                  La cuenta debe permanecer inactiva mientras su rol esté inactivo.
                </UsuariosAlert>
              )}
            </Stack>
          </DialogContent>
          <Divider />

          <DialogActions disableSpacing sx={{ px: { xs: 1.5, sm: 2 }, py: 0.75, flexWrap: 'wrap', gap: 0.75 }}>
            <Button
              color="inherit"
              disabled={ocupado || !hayCambios}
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
              disabled={deshabilitado || (!esCreacion && !hayCambios)}
              startIcon={submitting
                ? <CircularProgress size={16} color="inherit" />
                : undefined}
            >
              {submitting ? 'Guardando...' :
                esCreacion ? 'Guardar usuario' : 'Guardar cambios'}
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
          title={textoConfirmacion?.titulo}
          description={textoConfirmacion?.mensaje}
          confirmText={textoConfirmacion?.boton}
          cancelText={esAdvertencia ? 'Permanecer aquí' : confirmacion === 'guardar' ? 'Seguir editando' : 'Cancelar'}
          variant={confirmacion === 'salir' ? 'discard' : confirmacion === 'restaurar'
            ? (esCreacion ? 'clear' : 'restore') : 'save'}
          primaryAction={esAdvertencia ? 'cancel' : 'confirm'}
          loading={submitting}
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarAccion}
        />
      </Box>
    </>
  )
}