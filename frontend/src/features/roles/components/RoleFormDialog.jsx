import { AVISO_EDICION } from '@shared/components/textosConfirmacion'
import { validarNavegacion } from '../../../shared/utils/validarNavegacion.js'
import { useRef, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  TextField,
} from '@mui/material'
import {
  Plus,
  Pencil,
  RotateCcw,
} from 'lucide-react'
import {
  admiteNombreRol,
  MAX_LONGITUD_NOMBRE_ROL,
  MODULOS,
  PRIVILEGIOS_POR_MODULO,
  PRIVILEGIOS_PROTEGIDOS_GERENTE,
  GERENTE_ID,
  esRolSistema,
  normalizarNombreRol,
  validarNombreRol,
} from '../services/rolesService'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import RolesAlert from './RolesAlert'
import ModulosGrid from './ModulosGrid'
// Obtiene únicamente los privilegios reconocidos por el sistema.
function obtenerPermisos(privilegios = {}) {
  return Object.fromEntries(
    MODULOS.map(modulo => [
      modulo,
      PRIVILEGIOS_POR_MODULO[modulo]
        .map(({ id }) => id)
        .filter(id => privilegios[modulo]?.includes(id)),
    ]).filter(([, ids]) => ids.length > 0)
  )
}
function obtenerValores(rol) {
  return {
    nombre: rol?.nombre ?? '',
    privilegios: obtenerPermisos(rol?.privilegios),
  }
}
function crearSnapshot(datos) {
  return JSON.stringify({
    nombre: normalizarNombreRol(datos.nombre),
    privilegios: obtenerPermisos(datos.privilegios),
  })
}
const campoSx = {
  '& .MuiInputBase-root': {
    minHeight: 40,
    fontSize: 13,
  },
  '& .MuiFormHelperText-root': { mx: 0, fontSize: 11.5 },
  '& .MuiInputBase-input.Mui-disabled': {
    WebkitTextFillColor: 'unset',
    color: 'text.secondary',
  },
  '& .MuiInputLabel-root.Mui-disabled, & .MuiSelect-icon.Mui-disabled': {
    color: 'text.secondary',
  },
  '& .MuiOutlinedInput-root.Mui-disabled .MuiOutlinedInput-notchedOutline': {
    borderColor: 'divider',
  },
}
function Confirmar({ tipo, isCreate, onCancel, onConfirm, submitting }) {
  const esSalida = tipo === 'salir'
  const esRestaurar = tipo === 'restaurar'
  const esDescarte = esSalida || esRestaurar
  const accionRestaurar = isCreate ? 'Limpiar formulario' : 'Restaurar valores'
  const title = esSalida
    ? '¿Abandonar el formulario?'
    : esRestaurar
      ? (isCreate ? '¿Limpiar el formulario?' : '¿Restaurar los valores del rol?')
      : '¿Guardar los cambios?'
  const description = esDescarte
    ? 'Se perderán los cambios sin guardar.'
    : AVISO_EDICION

  return (
    <ConfirmDialog
      open={Boolean(tipo)}
      onClose={onCancel}
      onConfirm={onConfirm}
      title={title}
      description={description}
      variant={esSalida ? 'discard' : esRestaurar ? (isCreate ? 'clear' : 'restore') : 'save'}
      cancelText="Seguir editando"
      confirmText={esSalida ? 'Salir del formulario' : esRestaurar ? accionRestaurar : 'Guardar cambios'}
      primaryAction={esDescarte ? 'cancel' : 'confirm'}
      loading={submitting}
      loadingText="Guardando..."
    />
  )
}
export default function RoleFormDialog({
  open,
  mode = 'create',
  initialData,
  onClose,
  onSubmit,
  onError,
  submitting = false,
}) {
  const isCreate = mode === 'create'
  const protegido = !isCreate && esRolSistema(initialData)
  const esGerente = !isCreate && Number(initialData?.id) === GERENTE_ID
  const [datos, setDatos] = useState(() => obtenerValores())
  const [touched, setTouched] = useState(false)
  const [intentoGuardar, setIntentoGuardar] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)
  const [inicial, setInicial] = useState(() => obtenerValores())
  const nombreRef = useRef(null)
  const enviando = useRef(false)
  // Al abrir (o cambiar de rol) el formulario arranca con los datos del rol
  const apertura = open ? (isCreate ? 'nuevo' : initialData) : null
  const [aperturaAnterior, setAperturaAnterior] = useState(null)
  if (apertura !== aperturaAnterior) {
    setAperturaAnterior(apertura)
    if (open) {
      const valores = obtenerValores(isCreate ? null : initialData)
      setInicial(valores)
      setDatos(valores)
      setTouched(false)
      setIntentoGuardar(false)
      setConfirmacion(null)
    }
  }
  const actualizar = (campo, valor) => {
    setDatos(prev => ({ ...prev, [campo]: valor }))
  }
  const permisos = obtenerPermisos(datos.privilegios)
  const modulos = Object.keys(permisos)
  const errorNombre = protegido ? '' : validarNombreRol(datos.nombre, initialData?.id)
  const hayCambios =
    crearSnapshot(datos) !== crearSnapshot(inicial)
  const errorPermisos = !modulos.length
    ? 'Selecciona al menos un privilegio.'
    : ''
  // Conserva los permisos esenciales incluso al deseleccionar todos.
  const cambiarPrivilegios = nuevos => {
    if (submitting) return
    const resultado = obtenerPermisos(nuevos)
    if (esGerente) {
      Object.entries(PRIVILEGIOS_PROTEGIDOS_GERENTE)
        .forEach(([modulo, ids]) => {
          resultado[modulo] = [
            ...new Set([
              ...(resultado[modulo] ?? []),
              ...ids,
            ]),
          ]
        })
    }
    actualizar('privilegios', resultado)
  }
  function validarFormulario() {
    setTouched(true)
    setIntentoGuardar(true)
    if (errorNombre) {
      onError?.()
      nombreRef.current?.focus()
      return false
    }
    if (errorPermisos) {
      onError?.()
      return false
    }
    if (esGerente) {
      onError?.('El rol Gerente no se puede modificar.')
      return false
    }
    return true
  }
  async function guardar() {
    if (submitting || enviando.current) return
    if ((!isCreate && !hayCambios) || !validarFormulario()) return
    enviando.current = true
    setConfirmacion(null)
    try {
      await onSubmit({
        ...(!protegido && { nombre: normalizarNombreRol(datos.nombre) }),
        modulos,
        privilegios: permisos,
      })
    } finally {
      enviando.current = false
    }
  }
  function handleSubmit(event) {
    event.preventDefault()
    if (submitting || enviando.current) return
    if (!isCreate && !hayCambios) return
    if (!validarFormulario()) return
    if (isCreate) {
      guardar()
    } else {
      setConfirmacion('guardar')
    }
  }
  function handleCancel() {
    if (submitting || enviando.current) return
    if (hayCambios) {
      setConfirmacion('salir')
    } else {
      onClose()
    }
  }
  function restaurar() {
    setDatos(obtenerValores(inicial))
    setTouched(false)
    setIntentoGuardar(false)
    setConfirmacion(null)
  }
  function confirmarAccion() {
    if (submitting || enviando.current) return
    if (confirmacion === 'salir') {
      setConfirmacion(null)
      onClose()
    } else if (confirmacion === 'restaurar') {
      restaurar()
    } else {
      guardar()
    }
  }
  const IconoTitulo = isCreate ? Plus : Pencil
  return (
    <>
      <Dialog
        open={open}
        onClose={(_, reason) => {
          if (reason === 'escapeKeyDown' && !confirmacion) handleCancel()
        }}
        maxWidth={false}
        aria-labelledby="role-form-title"
        slotProps={{
          paper: {
            component: 'form',
            noValidate: true,
            onSubmit: handleSubmit,
            sx: {
              width: 'calc(100% - 32px)',
              maxWidth: 820,
              maxHeight: 'min(90dvh, calc(100dvh - 32px))',
              borderRadius: 3,
              overflow: 'hidden',
              m: 1,
            },
          },
        }}
      >
        <DialogTitle id="role-form-title" sx={{ px: { xs: 1.5, sm: 2 }, py: 1, flexShrink: 0 }}>
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              component="span"
              sx={{
                width: 34,
                height: 34,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 2,
                bgcolor: 'action.hover',
                color: 'primary.main',
              }}
            >
              <IconoTitulo size={21} aria-hidden="true" />
            </Box>
            <Box component="span" sx={{ display: 'grid', gap: 0.25, flex: 1, minWidth: 0 }}>
              <Typography component="span" variant="body1">
                {isCreate ? 'Crear rol' : 'Editar rol'}
              </Typography>
              <Typography component="span" variant="caption" color="text.secondary">
                Configura la información y los permisos de acceso.
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent dividers sx={{ p: { xs: 1.25, sm: 1.5 }, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Box sx={{
            display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0,
          }}>
            {/* Información general */}
            <Box>
              <Typography sx={{ mb: 1.25 }}>
                Información del rol
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    sm: 'repeat(2, minmax(0, 1fr))',
                  },
                  gap: 1,
                  alignItems: 'start',
                }}
              >
                <TextField
                  label="Nombre del rol"
                  required
                  inputRef={nombreRef}
                  value={datos.nombre}
                  onChange={e => {
                    const valor = e.target.value.normalize('NFC')
                    if (!protegido) {
                      setTouched(true)
                      actualizar('nombre', valor)
                    }
                  }}
                  onBlur={() => {
                    if (protegido) return
                    if (admiteNombreRol(datos.nombre)) actualizar('nombre', normalizarNombreRol(datos.nombre))
                    setTouched(true)
                  }}
                  onKeyDown={(event) => {
                    if (!protegido && !submitting) validarNavegacion(event, errorNombre, () => setTouched(true))
                  }}
                  disabled={protegido || submitting}
                  placeholder="Ej. Auxiliar administrativo"
                  error={touched && Boolean(errorNombre)}
                  helperText={
                    protegido
                      ? 'El nombre de los roles predeterminados no se puede modificar'
                      : touched && errorNombre
                        ? errorNombre
                        : `Entre 3 y ${MAX_LONGITUD_NOMBRE_ROL} caracteres.`
                  }
                  slotProps={{
                    htmlInput: {
                      maxLength: MAX_LONGITUD_NOMBRE_ROL,
                    },
                  }}
                  size="small"
                  fullWidth
                  sx={campoSx}
                />
              </Box>
            </Box>
            {intentoGuardar && errorPermisos && (
              <RolesAlert severity="error" sx={{ flexShrink: 0 }}>
                {errorPermisos}
              </RolesAlert>
            )}
            <Box
              sx={{
                pointerEvents: submitting ? 'none' : 'auto',
                opacity: submitting ? 0.7 : 1,
                display: 'flex',
                flexDirection: 'column',
                flex: '1 1 auto',
                minHeight: 0,
              }}
              inert={submitting || undefined}
            >
              <ModulosGrid
                key={isCreate ? 'crear' : initialData?.id}
                idRol={initialData?.id}
                privilegios={datos.privilegios}
                onPrivilegiosChange={cambiarPrivilegios}
                privilegiosProtegidos={
                  esGerente ? PRIVILEGIOS_PROTEGIDOS_GERENTE : {}
                }
                disabled={submitting}
              />
            </Box>
          </Box>
        </DialogContent>
        <DialogActions
          sx={{
            px: { xs: 1.25, sm: 2 },
            py: 0.75,
            gap: 0.5,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <Button
            color="inherit"
            startIcon={<RotateCcw size={16} />}
            disabled={!hayCambios || submitting}
            onClick={() => setConfirmacion('restaurar')}
          >
            {isCreate ? 'Limpiar formulario' : 'Restaurar valores'}
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            color="inherit"
            onClick={handleCancel}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            type="submit"
            disabled={submitting || (!isCreate && !hayCambios)}
          >
            {submitting
              ? 'Guardando...'
              : isCreate
                ? 'Crear rol'
                : 'Guardar cambios'}
          </Button>
        </DialogActions>
      </Dialog>
      <Confirmar
        isCreate={isCreate}
        tipo={confirmacion}
        onCancel={() => setConfirmacion(null)}
        onConfirm={confirmarAccion}
        submitting={submitting}
      />
    </>
  )
}
