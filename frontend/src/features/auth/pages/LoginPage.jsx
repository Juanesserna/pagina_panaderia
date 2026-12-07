import { useLocation, useNavigate } from 'react-router-dom'
import { LoginModal } from '../components/LoginModal'
import { ROUTES } from '@app/router/routes'
import { iniciarSesionSimulada } from '../services/authService'

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation()

  const isDark =
    localStorage.getItem('alhorno-dark') === 'true'

  const vuelveATienda = [ROUTES.CHECKOUT, ROUTES.MIS_PEDIDOS].includes(state?.from)

  const handleSuccess = ({ registro } = {}) => {
    const panel = !registro && !vuelveATienda
    iniciarSesionSimulada({ panel })
    const destinoPublico = vuelveATienda ? state.from : ROUTES.LANDING
    const destinoPanel = Object.values(ROUTES).includes(state?.from) ? state.from : ROUTES.DASHBOARD
    navigate(panel ? destinoPanel : destinoPublico, { replace: true })
  }

  return (
    <LoginModal
      isOpen
      isDark={isDark}
      onClose={() =>
        navigate(vuelveATienda ? state.from : ROUTES.LANDING, {
          replace: true,
        })
      }
      onSuccess={handleSuccess}
    />
  )
}