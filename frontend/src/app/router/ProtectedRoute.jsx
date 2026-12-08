import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Alert, Box, Button } from '@mui/material'
import { ROUTES } from './routes'
import { cerrarSesion, getIdCuentaSesion } from '@features/auth/services/authService'
import usePerfil from '@features/usuarios/hooks/usePerfil'

export default function ProtectedRoute() {
  const location = useLocation()
  const { usuario, loading, error } = usePerfil()

  if (getIdCuentaSesion() == null) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />
  }

  if (loading) return <Box sx={{ p: 2 }}>Cargando cuenta…</Box>

  if (error || !usuario) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="warning" action={<Button color="inherit" onClick={cerrarSesion}>Cerrar sesión</Button>}>
          {error || 'No se pudo verificar la cuenta de la sesión.'}
        </Alert>
      </Box>
    )
  }

  return <Outlet />
}
