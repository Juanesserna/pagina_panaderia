import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { useEffect, useState } from 'react'
import {
  Box,
  Typography,
  Button,
  MenuItem,
  Checkbox,
  Collapse,
  FormControl,
  FormHelperText,
} from '@mui/material'
import {
  IconUserCircle,
  IconMail,
  IconId,
} from '@tabler/icons-react'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import { getColors, fonts } from '@app/theme/colors'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import useAuthForm, {
  LOGIN_FIELDS,
  REGISTER_FIELDS,
} from '../hooks/useAuthForm'
import {
  DOC_TYPES,
  NUMERIC_DOCS,
  maximoDocumento,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_RULES,
} from '../utils/authValidations'
import AuthLayout from './AuthLayout'
import AuthField from './AuthField'
import PasswordRequirements from './PasswordRequirements'
import TermsDialog from './TermsDialog'
import { ForgotPasswordModal } from './ForgotPasswordModal'
const grid2 = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    sm: 'repeat(2, minmax(0, 1fr))',
  },
  gap: 2,
}
const CONSENTS = [
  {
    name: 'acceptTerms',
    text: 'He leído y acepto los',
    link: 'términos y condiciones.',
    type: 'terms',
  },
  {
    name: 'acceptPrivacy',
    text: 'Autorizo el tratamiento de mis datos conforme a la',
    link: 'política de tratamiento de datos personales.',
    type: 'privacy',
  },
]
export function LoginModal({
  isOpen,
  onClose,
  onSuccess,
  isDark,
}) {
  const [mode, setMode] = useState('login')
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const [documentOpen, setDocumentOpen] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [formVersion, setFormVersion] = useState(0)
  const register = mode === 'register'
  const c = getColors(isDark)
  const auth = useAuthForm({
    fields: register ? REGISTER_FIELDS : LOGIN_FIELDS,
    mode,
  })
  const { notificaciones, mostrarNotificacion, cerrarNotificacion } = useNotificaciones({ deduplicar: true })
  const { notice, setNotice } = auth
  const showPasswordRequirements = register && (
    passwordFocused || Boolean(auth.limitesPassword.password) ||
    (auth.form.password.length > 0 &&
      PASSWORD_RULES.some((rule) => !rule.test(auth.form.password)))
  )
  // Reutiliza las notificaciones del aplicativo y consume cada aviso.
  useEffect(() => {
    if (!notice) return
    if (notice === 'validacion') mostrarNotificacion(MENSAJE_VALIDACION)
    else mostrarNotificacion('error', 'No se pudo completar la operación', notice)
    setNotice('')
  }, [notice, setNotice, mostrarNotificacion])
  const textColor = isDark ? '#F2E9DD' : '#4A2E17'
  const mutedColor = isDark ? '#C4B5A6' : '#796655'
  const primaryColor = isDark ? c.accent : '#A65B2B'
  const linkColor = isDark ? '#E5A575' : '#A65B2B'
  const buttonTextColor = isDark ? c.bg : '#FFFFFF'
  const fieldProps = { auth, isDark }
  const linkSx = {
    color: linkColor,
    fontFamily: fonts.sans,
    textTransform: 'none',
    fontWeight: 600,
    textDecoration: 'underline',
    minWidth: 0,
    p: 0,
    verticalAlign: 'baseline',
    '&:hover': {
      bgcolor: 'transparent',
      textDecoration: 'underline',
    },
  }
  // Ejecuta una acción después de descartar el formulario.
  const executeAction = (action) => {
    auth.resetForm()
    setPasswordFocused(false)
    setFormVersion((prev) => prev + 1)
    setPendingAction(null)
    if (action === 'close') {
      onClose()
      return
    }
    if (action === 'recovery') {
      setRecoveryOpen(true)
      return
    }
    setRecoveryOpen(false)
    setMode(action)
  }
  // Solicita confirmación únicamente si existen cambios.
  const requestAction = (action, dirty = auth.isDirty) => {
    if (auth.submitting || (!recoveryOpen && action === mode)) return
    if (dirty) {
      setPendingAction(action)
      return
    }
    executeAction(action)
  }
  // onSuccess recibe { registro, email, password, cliente? } y hace el login o el registro real.
  // Si el backend señala el documento o el correo (ya tienen cuenta), el aviso queda en ese campo.
  const handleSubmit = (event) => {
    return auth.handleSubmit(event, async ({ documentNumber, documentType, firstName, lastName, email, password }) => {
      if (!onSuccess) {
        onClose()
        return
      }
      try {
        await onSuccess({
          registro: register,
          email,
          password,
          cliente: register
            ? { nombre: `${firstName} ${lastName}`, tipoDocumento: documentType, numeroDocumento: documentNumber }
            : null,
        })
      } catch (error) {
        if (register && error?.details?.campo === 'numeroDocumento') {
          auth.setErrorDocumento(error.message)
          auth.setNotice('validacion')
          return
        }
        throw error
      }
    })
  }
  return (
    <>
      <AuthLayout
        open={isOpen && !recoveryOpen}
        onClose={() => requestAction('close')}
        title={
          register
            ? 'Crea tu cuenta'
            : 'Bienvenido de vuelta'
        }
        description={
          register
            ? 'Regístrate y disfruta de todo lo que Al Horno tiene para ti.'
            : 'Ingresa tus credenciales para acceder a tu cuenta.'
        }
        isDark={isDark}
        submitting={auth.submitting}
        wide={register}
      >
        <Box
          key={`${mode}-${formVersion}`}
          component="form"
          noValidate
          onSubmit={handleSubmit}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.defaultPrevented && !documentOpen && !pendingAction) {
              event.preventDefault()
              requestAction('close')
            }
          }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            gap: register ? 1.5 : 2,
            animation: 'authEnter 300ms ease-out both',
            '@keyframes authEnter': {
              from: { opacity: 0, transform: 'translateY(8px)' },
              to: { opacity: 1, transform: 'translateY(0)' },
            },
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          }}
        >
          {/* Información personal del registro */}
          {register && (
            <>
              <Box sx={grid2}>
                <AuthField
                  {...fieldProps}
                  name="documentType"
                  label="Tipo de documento"
                  select
                >
                  {DOC_TYPES.map(([id, label]) => (
                    <MenuItem key={id} value={id}>
                      {label}
                    </MenuItem>
                  ))}
                </AuthField>
                <AuthField
                  {...fieldProps}
                  name="documentNumber"
                  label="Número de documento"
                  icon={IconId}
                  disabled={!auth.form.documentType}
                  inputProps={{
                    maxLength: maximoDocumento(auth.form.documentType),
                    onPaste: auth.manejarPegadoDocumento,
                    inputMode: NUMERIC_DOCS.includes(
                      auth.form.documentType
                    )
                      ? 'numeric'
                      : 'text',
                  }}
                />
              </Box>
              <Box sx={grid2}>
                <AuthField
                  {...fieldProps}
                  name="firstName"
                  label="Nombres"
                  icon={IconUserCircle}
                  autoComplete="given-name"
                  inputProps={{ maxLength: NAME_MAX_LENGTH }}
                />
                <AuthField
                  {...fieldProps}
                  name="lastName"
                  label="Apellidos"
                  icon={IconUserCircle}
                  autoComplete="family-name"
                  inputProps={{ maxLength: NAME_MAX_LENGTH }}
                />
              </Box>
            </>
          )}
          {/* Credenciales compartidas */}
          <AuthField
            {...fieldProps}
            name="email"
            label="Correo electrónico"
            icon={IconMail}
            type="email"
            autoComplete={register ? 'email' : 'username'}
            inputProps={{ maxLength: EMAIL_MAX_LENGTH }}
          />
          <Box
            sx={
              register
                ? grid2
                : { display: 'grid', gap: 1.5 }
            }
          >
            <Box
              onFocusCapture={() => setPasswordFocused(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setPasswordFocused(false)
                }
              }}
              sx={{ minWidth: 0 }}
            >
              <AuthField
                {...fieldProps}
                name="password"
                label="Contraseña"
                type="password"
                autoComplete={
                  register
                    ? 'new-password'
                    : 'current-password'
                }
              />
            </Box>
            {register && (
              <AuthField
                {...fieldProps}
                name="confirmPassword"
                label="Confirmar contraseña"
                type="password"
                autoComplete="new-password"
              />
            )}
          </Box>
          {register ? (
            <>
              <Collapse in={showPasswordRequirements} timeout={200} unmountOnExit>
                <PasswordRequirements
                  password={auth.form.password}
                  limiteExcedido={Boolean(auth.limitesPassword.password)}
                  isDark={isDark}
                />
              </Collapse>
              {/* Autorizaciones independientes */}
              <Box>
                {CONSENTS.map(({ name, text, link, type }) => {
                  const error =
                    auth.touched[name] && auth.errors[name]
                  return (
                    <FormControl
                      key={name}
                      error={Boolean(error)}
                      fullWidth
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 0.5,
                        }}
                      >
                        <Checkbox
                          id={`auth-${name}`}
                          checked={auth.form[name]}
                          disabled={auth.submitting}
                          onChange={(event) => {
                            auth.updateField(
                              name,
                              event.target.checked
                            )
                            auth.touch(name)
                          }}
                          sx={{
                            p: 0.5,
                            color: error
                              ? 'error.main'
                              : mutedColor,
                            '&.Mui-checked': {
                              color: primaryColor,
                            },
                          }}
                        />
                        <Box sx={{ pt: 0.5 }}>
                          <Typography
                            component="label"
                            htmlFor={`auth-${name}`}
                            sx={{
                              fontFamily: fonts.sans,
                              fontSize: 12,
                              lineHeight: 1.6,
                              color: textColor,
                            }}
                          >
                            {text}{' '}
                          </Typography>
                          <Button
                            type="button"
                            onClick={() => setDocumentOpen(type)}
                            disabled={auth.submitting}
                            sx={{
                              ...linkSx,
                              display: 'inline',
                              fontSize: 12,
                              lineHeight: 1.6,
                              textAlign: 'left',
                            }}
                          >
                            {link}
                          </Button>
                        </Box>
                      </Box>
                      {error && (
                        <FormHelperText sx={{ ml: 4.5 }}>
                          {error}
                        </FormHelperText>
                      )}
                    </FormControl>
                  )
                })}
              </Box>
            </>
          ) : (
            <Box sx={{ textAlign: 'right' }}>
              <Button
                type="button"
                disabled={auth.submitting}
                onClick={() => requestAction('recovery')}
                sx={{ ...linkSx, fontSize: 12 }}
              >
                ¿Olvidaste tu contraseña?
              </Button>
            </Box>
          )}
          {/* Acción principal */}
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={auth.submitting}
            sx={{
              minHeight: 46,
              borderRadius: 2,
              bgcolor: primaryColor,
              color: buttonTextColor,
              fontFamily: fonts.sans,
              fontSize: 14,
              fontWeight: 600,
              textTransform: 'none',
              boxShadow: 'none',
              mt: register ? 0 : 0.5,
              '&:hover': {
                bgcolor: isDark ? '#DB925E' : '#8C4821',
                boxShadow: 'none',
              },
            }}
          >
            {auth.submitting
              ? 'Procesando...'
              : register
                ? 'Crear cuenta'
                : 'Iniciar sesión'}
          </Button>
          <Typography
            sx={{
              fontFamily: fonts.sans,
              fontSize: 12,
              color: mutedColor,
              textAlign: 'center',
              mt: register ? 0 : 0.5,
            }}
          >
            {register
              ? '¿Ya tienes una cuenta?'
              : '¿Todavía no tienes una cuenta?'}{' '}
            <Button
              type="button"
              disabled={auth.submitting}
              onClick={() =>
                requestAction(register ? 'login' : 'register')
              }
              sx={{ ...linkSx, fontSize: 12 }}
            >
              {register ? 'Inicia sesión' : 'Regístrate'}
            </Button>
          </Typography>
        </Box>
      </AuthLayout>
      {/* Consulta de documentos sin perder el formulario */}
      <TermsDialog
        open={Boolean(documentOpen)}
        type={documentOpen ?? 'terms'}
        onClose={() => setDocumentOpen(null)}
        onAccept={(acceptedType) => {
          const consent = CONSENTS.find(({ type }) => type === acceptedType)
          if (consent && !auth.submitting) {
            auth.updateField(consent.name, true)
            auth.touch(consent.name)
          }
        }}
        isDark={isDark}
      />
      {/* Confirmación de cambios sin guardar */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        variant="discard"
        title={
          recoveryOpen
            ? '¿Quieres salir de la recuperación?'
            : register
              ? '¿Quieres salir del registro?'
              : '¿Quieres salir del inicio de sesión?'
        }
        description="Si sales ahora, perderás la información que has ingresado."
        confirmText="Salir sin guardar"
        cancelText={
          recoveryOpen
            ? 'Continuar con la recuperación'
            : register
              ? 'Continuar con mi registro'
              : 'Continuar aquí'
        }
        primaryAction="cancel"
        onConfirm={() => {
          if (pendingAction) executeAction(pendingAction)
        }}
        onClose={() => setPendingAction(null)}
        loading={auth.submitting}
        isDark={isDark}
      />
      {isOpen && recoveryOpen && (
        <ForgotPasswordModal
          open
          onClose={(dirty) => requestAction('login', dirty)}
          isDark={isDark}
        />
      )}
      {/* Notificaciones globales de validación */}
      <NotificacionesContainer notificaciones={notificaciones} onClose={cerrarNotificacion} />
    </>
  )
}