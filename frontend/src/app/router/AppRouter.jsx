import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { ROUTES } from './routes'
import ProtectedRoute from './ProtectedRoute'
import MainLayout from '@layouts/MainLayout'
import PublicLayout from '@layouts/PublicLayout'

// Rutas públicas
const LandingPage = lazy(() => import('@features/landing/pages/LandingPage'))
const CatalogoPage = lazy(() => import('@features/landing/pages/CatalogoPage'))
const CheckoutPage = lazy(() => import('@features/landing/pages/CheckoutPage'))
const LoginPage = lazy(() => import('@features/auth/pages/LoginPage'))
const ActivarCuentaPage = lazy(() => import('@features/auth/pages/ActivarCuentaPage'))
const MiPerfilPage = lazy(() => import('@features/usuarios/pages/MiPerfilPage'))

// Rutas protegidas
const DashboardPage = lazy(() => import('@features/dashboard/pages/DashboardPage'))
const CategoriasPage = lazy(() => import('@features/categorias/pages/CategoriasPage'))
const ClientesPage = lazy(() => import('@features/clientes/pages/ClientesPage'))
const EmpleadosPage = lazy(() => import('@features/empleados/pages/EmpleadosPage'))
const ComprasPage = lazy(() => import('@features/compras/pages/ComprasPage'))
const InsumosPage = lazy(() => import('@features/insumos/pages/InsumosPage'))
const ProduccionPage = lazy(() => import('@features/produccion/pages/ProduccionPage'))
const ProductosPage = lazy(() => import('@features/productos/pages/ProductosPage'))
const AgregarRecetaPage = lazy(() => import('@features/productos/pages/AgregarRecetaPage'))
const ProveedoresPage = lazy(() => import('@features/proveedores/pages/ProveedoresPage'))
const RolesPage = lazy(() => import('@features/roles/pages/RolesPage'))
const UsuariosPage = lazy(() => import('@features/usuarios/pages/UsuariosPage'))
const VentasPage = lazy(() => import('@features/ventas/pages/VentasPage'))
const PedidosPage = lazy(() => import('@features/pedidos/pages/PedidosPage'))
const NotificacionesPage = lazy(() => import('@features/notificaciones/pages/NotificacionesPage'))
const MisPedidosPage = lazy(() => import('@features/perfil/pages/MisPedidosPage'))
const LicenciasPage = lazy(() => import('@features/landing/pages/LicenciasPage'))
const NosotrosPage = lazy(() => import('@features/landing/pages/NosotrosPage'))
const PedidosEspecialesPage = lazy(() => import('@features/landing/pages/PedidosEspecialesPage'))

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div>Cargando...</div>}>
        <Routes>
          {/* Rutas públicas con header, carrito y footer */}
          <Route element={<PublicLayout />}>
            <Route path={ROUTES.LANDING} element={<LandingPage />} />
            <Route path={ROUTES.CATALOGO} element={<CatalogoPage />} />
            <Route path={ROUTES.CHECKOUT} element={<CheckoutPage />} />
            <Route path={ROUTES.MIS_PEDIDOS} element={<MisPedidosPage />} />
            <Route path={ROUTES.LICENCIAS} element={<LicenciasPage />} />
            <Route path={ROUTES.NOSOTROS} element={<NosotrosPage />} />
            <Route path={ROUTES.PEDIDOS_ESPECIALES} element={<PedidosEspecialesPage />} />
          </Route>

          {/* Login sin layout */}
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.ACTIVAR_CUENTA} element={<ActivarCuentaPage />} />

          {/* Rutas protegidas, envueltas en el layout con sidebar/header */}
          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
              <Route path={ROUTES.PERFIL} element={<MiPerfilPage />} />
              <Route path={ROUTES.CATEGORIAS} element={<CategoriasPage />} />
              <Route path={ROUTES.CLIENTES} element={<ClientesPage />} />
              <Route path={ROUTES.EMPLEADOS} element={<EmpleadosPage />} />
              <Route path={ROUTES.COMPRAS} element={<ComprasPage />} />
              <Route path={ROUTES.INSUMOS} element={<InsumosPage />} />
              <Route path={ROUTES.PRODUCCION} element={<ProduccionPage />} />
              <Route path={ROUTES.PRODUCTOS} element={<ProductosPage />} />
              <Route path={ROUTES.AGREGAR_RECETA} element={<AgregarRecetaPage />} />
              <Route path={ROUTES.PROVEEDORES} element={<ProveedoresPage />} />
              <Route path={ROUTES.ROLES} element={<RolesPage />} />
              <Route path={ROUTES.USUARIOS} element={<UsuariosPage />} />
              <Route path={ROUTES.VENTAS} element={<VentasPage />} />
              <Route path={ROUTES.PEDIDOS} element={<PedidosPage />} />
              <Route path={ROUTES.NOTIFICACIONES} element={<NotificacionesPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
