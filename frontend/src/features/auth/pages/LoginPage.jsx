import { useLocation, useNavigate } from 'react-router-dom'
import { LoginModal } from '../components/LoginModal'
import { ROUTES } from '@app/router/routes'
import { MODULO_DE_RUTA, RUTA_DE_MODULO } from '@app/router/modulosRutas'
import { cerrarSesion, iniciarSesion, iniciarSesionTiendaSimulada, moduloInicio, tieneModulo } from '../services/authService'

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation()

  const isDark =
    localStorage.getItem('alhorno-dark') === 'true'

  const vuelveATienda = [ROUTES.CHECKOUT, ROUTES.MIS_PEDIDOS].includes(state?.from)

  const handleSuccess = async ({ registro, email, password } = {}) => {
    // TEMPORAL (4.9c): el registro y el ingreso desde la tienda siguen simulados
    if (registro || vuelveATienda) {
      iniciarSesionTiendaSimulada()
      navigate(vuelveATienda ? state.from : ROUTES.LANDING, { replace: true })
      return
    }

    const { estado, permisos, error } = await iniciarSesion({ email, password })
    if (estado !== 'lista') throw new Error(error || 'No se pudo cargar tu cuenta. Intenta de nuevo.')
    const inicio = moduloInicio(permisos)
    if (!inicio) {
      cerrarSesion()
      throw new Error('Esta cuenta no tiene acceso al panel.')
    }
    // Vuelve a la pantalla que pidió, si tiene permiso para verla; si no, a su pantalla de inicio
    const pedido = state?.from
    const puedeVolver = pedido === ROUTES.PERFIL || tieneModulo(permisos, MODULO_DE_RUTA[pedido])
    navigate(puedeVolver ? pedido : RUTA_DE_MODULO[inicio], { replace: true })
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
