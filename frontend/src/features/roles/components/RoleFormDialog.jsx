import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  TextField,
  MenuItem,
} from '@mui/material'
import {
  Plus,
  Pencil,
  RotateCcw,
} from 'lucide-react'
import {
  ESTADOS,
  MAX_LONGITUD_NOMBRE_ROL,
  motivoBloqueoDesactivar,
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
    estado: rol?.estado ?? 'Activo',
    privilegios: obtenerPermisos(rol?.privilegios),
  }
}
function crearSnapshot(datos) {
  return JSON.stringify({
    nombre: normalizarNombreRol(datos.nombre),
    estado: datos.estado,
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
    : 'Los cambios afectarán a los usuarios con este rol. Si lo desactivas, dejará de estar disponible para nuevas asignaciones y reactivaciones.'

  return (
    <ConfirmDialog
      open={Boolean(tipo)}
      onClose={onCancel}
      onConfirm={onConfirm}
      title={title}
      description={description}
      variant={esSalida ? 'discard' : esRestaurar ? (isCreate ? 'clear' : 'restore') : 'save'}
      cancelText="Seguir editando"
      confirmText={esSalida ? 'Salir del formulario' : esRestaurar ? accionRestaurar : 'Confirmar cambios'}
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
  const motivoDesactivar = isCreate ? '' : motivoBloqueoDesactivar(initialData)
  const [datos, setDatos] = useState(() => obtenerValores())
  const [touched, setTouched] = useState(false)
  const [intentoGuardar, setIntentoGuardar] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)
  const inicial = useRef(obtenerValores())
  const nombreRef = useRef(null)
  const enviando = useRef(false)
  useEffect(() => {
    if (!open) return
    const valores = obtenerValores(isCreate ? null : initialData)
    inicial.current = valores
    setDatos(valores)
    setTouched(false)
    setIntentoGuardar(false)
    setConfirmacion(null)
  }, [open, initialData, isCreate])
  const actualizar = (campo, valor) => {
    setDatos(prev => ({ ...prev, [campo]: valor }))
  }
  const permisos = obtenerPermisos(datos.privilegios)
  const modulos = Object.keys(permisos)
  const errorNombre = isCreate ? validarNombreRol(datos.nombre) : ''
  const hayCambios =
    crearSnapshot(datos) !== crearSnapshot(inicial.current)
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
      onError?.(errorNombre)
      nombreRef.current?.focus()
      return false
    }
    if (errorPermisos) {
      onError?.(errorPermisos)
      return false
    }
    if (!ESTADOS.includes(datos.estado)) {
      onError?.('Selecciona un estado válido.')
      return false
    }
    if (esGerente) {
      onError?.('El rol Gerente no se puede modificar.')
      return false
    }
    if (
      datos.estado === 'Inactivo' &&
      (protegido || inicial.current.estado === 'Activo') &&
      motivoDesactivar
    ) {
      onError?.(motivoDesactivar)
      return false
    }
    return true
  }
  async function guardar() {
    if (submitting || enviando.current) return
    if (!validarFormulario()) return
    enviando.current = true
    setConfirmacion(null)
    try {
      await onSubmit({
        ...(isCreate && { nombre: normalizarNombreRol(datos.nombre) }),
        estado: datos.estado,
        modulos,
        privilegios: permisos,
      })
    } finally {
      enviando.current = false
    }
  }
  function handleSubmit() {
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
    setDatos(obtenerValores(inicial.current))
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
        slotProps={{
          paper: {
            sx: {
              width: '94vw',
              maxWidth: 1250,
              height: '88dvh',
              maxHeight: '88dvh',
              borderRadius: 3,
              overflow: 'hidden',
              m: 1,
            },
          },
        }}
      >
        <DialogTitle sx={{ px: { xs: 1.5, sm: 2 }, py: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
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
              <IconoTitulo size={21} />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography fontWeight={700}>
                {isCreate ? 'Crear rol' : 'Editar rol'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Configura la información y los permisos de acceso.
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent dividers sx={{ p: { xs: 1.25, sm: 1.5 }, overflowY: 'auto' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {/* Información general */}
            <Box
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                p: 1.25,
              }}
            >
              <Typography fontWeight={600} fontSize={14} sx={{ mb: 1.25 }}>
                Información del rol
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    sm: 'minmax(110px, 0.65fr) minmax(0, 2fr) minmax(140px, 1fr)',
                  },
                  gap: 1.25,
                  alignItems: 'start',
                }}
              >
                <TextField
                  label="Identificador"
                  value={isCreate ? 'Automático' : initialData?.id ?? ''}
                  disabled
                  size="small"
                  fullWidth
                  sx={campoSx}
                />
                <TextField
                  label="Nombre del rol"
                  required
                  inputRef={nombreRef}
                  value={datos.nombre}
                  onChange={e => actualizar('nombre', e.target.value)}
                  onBlur={() => {
                    if (!isCreate) return
                    actualizar('nombre', normalizarNombreRol(datos.nombre))
                    setTouched(true)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Tab' || !isCreate || submitting) return
                    setTouched(true)
                    if (errorNombre) event.preventDefault()
                  }}
                  disabled={submitting}
                  placeholder="Ej. Auxiliar administrativo"
                  error={touched && Boolean(errorNombre)}
                  helperText={
                    !isCreate
                      ? 'Solo lectura.'
                      : touched && errorNombre
                        ? errorNombre
                        : `Entre 3 y ${MAX_LONGITUD_NOMBRE_ROL} caracteres.`
                  }
                  slotProps={{
                    htmlInput: {
                      readOnly: !isCreate,
                      maxLength: MAX_LONGITUD_NOMBRE_ROL,
                    },
                  }}
                  size="small"
                  fullWidth
                  sx={campoSx}
                />
                <TextField
                  select
                  label="Estado"
                  value={datos.estado}
                  onChange={e => actualizar('estado', e.target.value)}
                  disabled={protegido || submitting}
                  size="small"
                  fullWidth
                  sx={campoSx}
                  helperText={motivoDesactivar}
                >
                  {ESTADOS.map(estado => (
                    <MenuItem
                      key={estado}
                      value={estado}
                      disabled={estado === 'Inactivo' && Boolean(motivoDesactivar)}
                    >
                      {estado}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            </Box>
            {intentoGuardar && errorPermisos && (
              <RolesAlert severity="error">
                {errorPermisos}
              </RolesAlert>
            )}
            <Box
              sx={{
                pointerEvents: submitting ? 'none' : 'auto',
                opacity: submitting ? 0.7 : 1,
              }}
              inert={submitting || undefined}
            >
              <ModulosGrid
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
            onClick={handleSubmit}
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
