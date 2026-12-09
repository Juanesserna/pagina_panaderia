import { ROUTES } from './routes'

// Módulo (como en tb_permisos) de cada ruta del panel. Mi perfil no exige permisos.
export const MODULO_DE_RUTA = {
  [ROUTES.DASHBOARD]: 'Dashboard',
  [ROUTES.VENTAS]: 'Ventas',
  [ROUTES.PEDIDOS]: 'Pedidos',
  [ROUTES.PRODUCCION]: 'Producción',
  [ROUTES.COMPRAS]: 'Compras',
  [ROUTES.PROVEEDORES]: 'Proveedores',
  [ROUTES.INSUMOS]: 'Insumos',
  [ROUTES.PRODUCTOS]: 'Productos',
  [ROUTES.NUEVO_PRODUCTO]: 'Productos',
  [ROUTES.AGREGAR_RECETA]: 'Productos',
  [ROUTES.USUARIOS]: 'Usuarios',
  [ROUTES.CATEGORIAS]: 'Categorías',
  [ROUTES.CLIENTES]: 'Clientes',
  [ROUTES.EMPLEADOS]: 'Empleados',
  [ROUTES.ROLES]: 'Roles',
  [ROUTES.NOTIFICACIONES]: 'Notificaciones',
}

export const RUTA_DE_MODULO = Object.fromEntries(
  Object.entries(MODULO_DE_RUTA).filter(([ruta]) => ![ROUTES.NUEVO_PRODUCTO, ROUTES.AGREGAR_RECETA].includes(ruta))
    .map(([ruta, modulo]) => [modulo, ruta])
)
