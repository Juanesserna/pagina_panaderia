import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  Collapse,
} from '@mui/material'
import {
  IconMail,
  IconKey,
  IconCircleCheck,
} from '@tabler/icons-react'
import { getColors, fonts } from '@app/theme/colors'
import {
  NotificacionesContainer,
  useNotificaciones,
} from '@shared/notifications'
import useAuthForm from '../hooks/useAuthForm'
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_RULES,
} from '../utils/authValidations'
import AuthLayout from './AuthLayout'
import AuthField from './AuthField'
import PasswordRequirements from './PasswordRequirements'
import { solicitarCodigo, verificarCodigo, restablecerPassword } from '../services/cuentaService'

const STEPS = {
  email: {
    title: 'Recuperar contraseña',
    description: 'Ingresa tu correo electrónico para recuperar el acceso a tu cuenta.',
    fields: ['email'],
    button: 'Enviar código',
  },
  code: {
    title: 'Verificar correo',
    description: 'Si el correo pertenece a una cuenta activa, te enviamos un código de 6 números. Vence en 15 minutos.',
    fields: ['code'],
    button: 'Verificar código',
  },
  password: {
    title: 'Nueva contraseña',
    description: 'Ingresa y confirma tu nueva contraseña.',
    fields: ['password', 'confirmPassword'],
    button: 'Actualizar contraseña',
  },
  success: {
    title: 'Contraseña actualizada',
    description: 'Ya puedes iniciar sesión con tu nueva contraseña.',
    fields: [],
  },
}

export function ForgotPasswordModal({
  open,
  onClose,
  isDark,
}) {
  const [step, setStep] = useState('email')
  const [passwordFocused, setPasswordFocused] = useState(false)
  // Correo y código ya verificados: se usan en el último paso
  const [verificado, setVerificado] = useState({ email: '', codigo: '' })

  const current = STEPS[step]

  const auth = useAuthForm({
    fields: current.fields,
    mode: 'recovery',
  })

  const {
    notificaciones,
    mostrarNotificacion,
    cerrarNotificacion,
  } = useNotificaciones({ deduplicar: true })

  const { notice, setNotice } = auth

  const c = getColors(isDark)
  const primary = isDark ? c.accent : '#A65B2B'
  const primaryHover = isDark ? '#DB925E' : '#8C4821'
  const buttonText = isDark ? c.bg : '#FFFFFF'
  const linkColor = isDark ? '#E4A675' : '#A65B2B'

  const fieldProps = { auth, isDark }

  // Muestra los requisitos mientras se escribe
  // o cuando existen requisitos pendientes.
  const showPasswordRequirements =
    step === 'password' &&
    (
      passwordFocused || Boolean(auth.limitesPassword.password) ||
      (
        auth.form.password.length > 0 &&
        PASSWORD_RULES.some(
          (rule) => !rule.test(auth.form.password)
        )
      )
    )

  useEffect(() => {
    if (!notice) return

    if (notice === 'validacion') mostrarNotificacion(MENSAJE_VALIDACION)
    else mostrarNotificacion('error', 'No se pudo completar la operación', notice)

    setNotice('')
  }, [notice, setNotice, mostrarNotificacion])

  const requestClose = () => {
    if (!auth.submitting) {
      onClose(step !== 'success' && auth.isDirty)
    }
  }

  const handleSubmit = (event) =>
    auth.handleSubmit(event, async () => {
      if (step === 'email') {
        await solicitarCodigo(auth.form.email.trim())
        auth.resetValidation()
        setStep('code')
      } else if (step === 'code') {
        const email = auth.form.email.trim()
        const codigo = auth.form.code.trim()
        await verificarCodigo(email, codigo)
        setVerificado({ email, codigo })
        auth.resetValidation()
        setPasswordFocused(false)
        setStep('password')
      } else if (step === 'password') {
        await restablecerPassword(verificado.email, verificado.codigo, auth.form.password)
        auth.clearSensitiveFields()
        setVerificado({ email: '', codigo: '' })
        setPasswordFocused(false)
        setStep('success')
      }
    })

  // Pide otro código al mismo correo (el anterior deja de servir)
  const reenviarCodigo = async () => {
    try {
      await solicitarCodigo(auth.form.email.trim())
      mostrarNotificacion('info', 'Código reenviado', 'Revisa tu correo: el código anterior ya no sirve.')
    } catch (error) {
      mostrarNotificacion('error', 'No se pudo reenviar el código', error.message)
    }
  }

  const changeEmail = () => {
    auth.resetForm({
      email: auth.form.email,
    })

    setPasswordFocused(false)
    setStep('email')
  }

  const buttonSx = {
    minHeight: 46,
    borderRadius: 2,
    bgcolor: primary,
    color: buttonText,
    fontFamily: fonts.sans,
    fontSize: 14,
    fontWeight: 600,
    textTransform: 'none',
    boxShadow: 'none',

    '&:hover': {
      bgcolor: primaryHover,
      color: buttonText,
      boxShadow: 'none',
    },
  }

  const linkSx = {
    color: linkColor,
    fontFamily: fonts.sans,
    textTransform: 'none',
    fontWeight: 600,
    fontSize: 12,
    textDecoration: 'underline',
    '&:hover': {
      color: isDark ? '#F2C39D' : '#8C4821',
      textDecoration: 'underline',
      bgcolor: 'transparent',
    },
    '&.Mui-focusVisible': {
      outline: `2px solid ${linkColor}`,
      outlineOffset: 3,
    },
  }

  return (
    <>
      <AuthLayout
        open={open}
        onClose={requestClose}
        backLabel="Volver al inicio de sesión"
        title={current.title}
        description={current.description}
        isDark={isDark}
        submitting={auth.submitting}
      >
        <Box
          key={step}
          component={step === 'success' ? 'div' : 'form'}
          onSubmit={
            step === 'success'
              ? undefined
              : handleSubmit
          }
          noValidate
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.defaultPrevented
            ) {
              event.preventDefault()
              requestClose()
            }
          }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            animation: 'recoveryEnter 300ms ease-out both',

            '@keyframes recoveryEnter': {
              from: {
                opacity: 0,
                transform: 'translateY(8px)',
              },
              to: {
                opacity: 1,
                transform: 'translateY(0)',
              },
            },

            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
            },
          }}
        >
          {/* Paso 1: correo electrónico */}
          {step === 'email' && (
            <AuthField
              {...fieldProps}
              name="email"
              label="Correo electrónico"
              icon={IconMail}
              type="email"
              autoComplete="email"
              inputProps={{
                maxLength: EMAIL_MAX_LENGTH,
              }}
            />
          )}

          {/* Paso 2: código de verificación */}
          {step === 'code' && (
            <AuthField
              {...fieldProps}
              name="code"
              label="Código de verificación"
              icon={IconKey}
              autoComplete="one-time-code"
              inputProps={{
                inputMode: 'numeric',
                maxLength: 6,
              }}
            />
          )}

          {/* Paso 3: nueva contraseña */}
          {step === 'password' && (
            <>
              <Box
                onFocusCapture={() =>
                  setPasswordFocused(true)
                }
                onBlurCapture={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget
                    )
                  ) {
                    setPasswordFocused(false)
                  }
                }}
                sx={{ minWidth: 0 }}
              >
                <AuthField
                  {...fieldProps}
                  name="password"
                  label="Nueva contraseña"
                  type="password"
                  autoComplete="new-password"
                />
              </Box>

              {/* Requisitos dinámicos */}
              <Collapse
                in={showPasswordRequirements}
                timeout={200}
                unmountOnExit
              >
                <PasswordRequirements
                  password={auth.form.password}
                  limiteExcedido={Boolean(auth.limitesPassword.password)}
                  isDark={isDark}
                />
              </Collapse>

              <AuthField
                {...fieldProps}
                name="confirmPassword"
                label="Confirmar contraseña"
                type="password"
                autoComplete="new-password"
              />
            </>
          )}

          {/* Paso 4: resultado de la demostración */}
          {step === 'success' ? (
            <>
              <Box
                sx={{
                  textAlign: 'center',
                  color: isDark
                    ? '#81C784'
                    : '#2E7D32',
                }}
              >
                <IconCircleCheck size={48} />
              </Box>

              <Button
                type="button"
                variant="contained"
                onClick={requestClose}
                sx={buttonSx}
              >
                Volver al inicio de sesión
              </Button>
            </>
          ) : (
            <>
              <Button
                type="submit"
                variant="contained"
                disabled={auth.submitting}
                sx={buttonSx}
              >
                {auth.submitting
                  ? 'Procesando...'
                  : current.button}
              </Button>

              {step === 'code' && (
                <Button
                  type="button"
                  disabled={auth.submitting}
                  onClick={changeEmail}
                  sx={linkSx}
                >
                  Cambiar correo
                </Button>
              )}

              {step === 'code' && (
                <Button
                  type="button"
                  disabled={auth.submitting}
                  onClick={reenviarCodigo}
                  sx={linkSx}
                >
                  Enviar otro código
                </Button>
              )}
            </>
          )}
        </Box>
      </AuthLayout>

      <NotificacionesContainer
        notificaciones={notificaciones}
        onClose={cerrarNotificacion}
      />
    </>
  )
}