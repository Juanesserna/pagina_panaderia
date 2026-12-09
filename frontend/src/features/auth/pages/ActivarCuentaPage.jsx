import { MENSAJE_VALIDACION } from '@shared/notifications/mensajesValidacion'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Box, Button, CircularProgress, Collapse, Typography } from '@mui/material'
import { IconCircleCheck, IconLinkOff } from '@tabler/icons-react'
import { fonts } from '@app/theme/colors'
import { ROUTES } from '@app/router/routes'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import useAuthForm from '../hooks/useAuthForm'
import { PASSWORD_RULES } from '../utils/authValidations'
import AuthLayout from '../components/AuthLayout'
import AuthField from '../components/AuthField'
import PasswordRequirements from '../components/PasswordRequirements'
import { aceptarInvitacion, verificarInvitacion } from '../services/cuentaService'

// Enlace de invitación (/activar-cuenta?token=...): el empleado crea su contraseña y su cuenta queda activa.
export default function ActivarCuentaPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const isDark = localStorage.getItem('alhorno-dark') === 'true'

  // 'verificando' | 'lista' | 'invalida' | 'activada'
  const [estado, setEstado] = useState(token ? 'verificando' : 'invalida')
  const [cuenta, setCuenta] = useState(null)
  const [errorEnlace, setErrorEnlace] = useState('')
  const [passwordFocused, setPasswordFocused] = useState(false)

  const auth = useAuthForm({ fields: ['password', 'confirmPassword'], mode: 'recovery' })
  const { notice, setNotice } = auth
  const { notificaciones, mostrarNotificacion, cerrarNotificacion } = useNotificaciones({ deduplicar: true })

  useEffect(() => {
    if (!token) return
    let vigente = true
    verificarInvitacion(token)
      .then((datos) => {
        if (!vigente) return
        setCuenta(datos)
        setEstado('lista')
      })
      .catch((error) => {
        if (!vigente) return
        setErrorEnlace(error.message)
        setEstado('invalida')
      })
    return () => {
      vigente = false
    }
  }, [token])

  useEffect(() => {
    if (!notice) return
    if (notice === 'validacion') mostrarNotificacion(MENSAJE_VALIDACION)
    else mostrarNotificacion('error', 'No se pudo activar la cuenta', notice)
    setNotice('')
  }, [notice, setNotice, mostrarNotificacion])

  const irALogin = () => navigate(ROUTES.LOGIN, { replace: true })

  const handleSubmit = (event) =>
    auth.handleSubmit(event, async () => {
      await aceptarInvitacion(token, auth.form.password)
      auth.clearSensitiveFields()
      setEstado('activada')
    })

  const showPasswordRequirements =
    passwordFocused || Boolean(auth.limitesPassword.password) ||
    (auth.form.password.length > 0 && PASSWORD_RULES.some((rule) => !rule.test(auth.form.password)))

  const primary = isDark ? '#E4A675' : '#A65B2B'
  const buttonSx = {
    minHeight: 46,
    borderRadius: 2,
    bgcolor: primary,
    color: isDark ? '#1A120D' : '#FFFFFF',
    fontFamily: fonts.sans,
    fontSize: 14,
    fontWeight: 600,
    textTransform: 'none',
    boxShadow: 'none',
    '&:hover': { bgcolor: isDark ? '#DB925E' : '#8C4821', boxShadow: 'none' },
  }

  const textos = {
    verificando: { title: 'Activar cuenta', description: 'Revisando tu enlace de invitación...' },
    lista: {
      title: 'Crea tu contraseña',
      description: `Hola, ${cuenta?.nombre ?? ''}. Crea la contraseña con la que entrarás como ${cuenta?.email ?? ''}.`,
    },
    invalida: {
      title: 'Enlace no válido',
      description: errorEnlace || 'El enlace no es válido o ya venció. Pídele al Gerente una nueva invitación.',
    },
    activada: { title: 'Cuenta activada', description: 'Ya puedes iniciar sesión con tu correo y tu nueva contraseña.' },
  }[estado]

  return (
    <>
      <AuthLayout
        open
        onClose={irALogin}
        backLabel="Ir al inicio de sesión"
        title={textos.title}
        description={textos.description}
        isDark={isDark}
        submitting={auth.submitting}
      >
        {estado === 'verificando' && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress size={32} />
          </Box>
        )}

        {estado === 'lista' && (
          <Box component="form" onSubmit={handleSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box
              onFocusCapture={() => setPasswordFocused(true)}
              onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPasswordFocused(false)
              }}
              sx={{ minWidth: 0 }}
            >
              <AuthField auth={auth} isDark={isDark} name="password" label="Contraseña" type="password" autoComplete="new-password" />
            </Box>
            <Collapse in={showPasswordRequirements} timeout={200} unmountOnExit>
              <PasswordRequirements
                password={auth.form.password}
                limiteExcedido={Boolean(auth.limitesPassword.password)}
                isDark={isDark}
              />
            </Collapse>
            <AuthField auth={auth} isDark={isDark} name="confirmPassword" label="Confirmar contraseña" type="password" autoComplete="new-password" />
            <Button type="submit" variant="contained" disabled={auth.submitting} sx={buttonSx}>
              {auth.submitting ? 'Activando...' : 'Activar mi cuenta'}
            </Button>
          </Box>
        )}

        {(estado === 'invalida' || estado === 'activada') && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ textAlign: 'center', color: estado === 'activada' ? 'success.main' : 'warning.main' }}>
              {estado === 'activada' ? <IconCircleCheck size={48} /> : <IconLinkOff size={48} />}
            </Box>
            {estado === 'invalida' && (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                Si ya activaste tu cuenta, inicia sesión. Si olvidaste tu contraseña, usa “¿Olvidaste tu contraseña?”.
              </Typography>
            )}
            <Button type="button" variant="contained" onClick={irALogin} sx={buttonSx}>
              Iniciar sesión
            </Button>
          </Box>
        )}
      </AuthLayout>

      <NotificacionesContainer notificaciones={notificaciones} onClose={cerrarNotificacion} />
    </>
  )
}
