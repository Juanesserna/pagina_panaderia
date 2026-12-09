import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Alert, Box, Button } from '@mui/material'
import { ROUTES } from './routes'
import { MODULO_DE_RUTA, RUTA_DE_MODULO } from './modulosRutas'
import { cargarSesion, cerrarSesion, esCuentaCliente, moduloInicio, tieneModulo, useSesion } from '@features/auth/services/authService'

// Panel: exige sesión y permiso sobre el módulo de la ruta (si no lo tiene, va a su pantalla de inicio)
export default function ProtectedRoute() {
  const location = useLocation()
  const { estado, usuario, permisos, error } = useSesion()

  // Al abrir el panel con un token guardado, se lee la cuenta del backend
  useEffect(() => {
    if (estado === 'cargando') cargarSesion()
  }, [estado])

  if (estado === 'sin-sesion') {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />
  }

  if (estado === 'cargando') return <Box sx={{ p: 2 }}>Cargando cuenta…</Box>

  if (estado === 'error') {
    return (
      <Box sx={{ p: 2 }}>
        <Alert
          severity="warning"
          action={
            <>
              <Button color="inherit" onClick={cargarSesion}>Reintentar</Button>
              <Button color="inherit" onClick={cerrarSesion}>Cerrar sesión</Button>
            </>
          }
        >
          {error || 'No se pudo verificar la cuenta de la sesión.'}
        </Alert>
      </Box>
    )
  }

  // Los clientes compran en la tienda; el panel es solo para empleados
  if (esCuentaCliente(usuario)) return <Navigate to={ROUTES.MIS_PEDIDOS} replace />

  const modulo = MODULO_DE_RUTA[location.pathname]
  if (modulo && !tieneModulo(permisos, modulo)) {
    const inicio = RUTA_DE_MODULO[moduloInicio(permisos)] ?? ROUTES.PERFIL
    return <Navigate to={inicio} replace />
  }

  return <Outlet />
}
