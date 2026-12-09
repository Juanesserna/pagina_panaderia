// Permisos: un módulo y una acción, igual que tb_permisos (scripts 02, 03 y 08).
// En PostgreSQL se leen de tb_roles_permisos; este catálogo lo usa la versión en memoria
// (pruebas y desarrollo sin base) y debe coincidir con los scripts: 89 permisos.

export const CATALOGO_PERMISOS = Object.freeze({
  Dashboard: ['Filtrar por fecha', 'Exportar reportes'],
  Ventas: ['Buscar', 'Crear venta', 'Filtrar', 'Registrar captura de pago', 'Ver comprobante', 'Anular venta', 'Cambiar estado'],
  Pedidos: ['Buscar', 'Crear pedido', 'Filtrar', 'Registrar abonos', 'Ver comprobante', 'Ver abonos', 'Cambiar estado',
    'Generar orden de producción', 'Ver detalle'],
  Producción: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Filtrar', 'Ver detalle', 'Cambiar estado'],
  Insumos: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Compras: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Proveedores: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Categorías: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Productos: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Usuarios: ['Buscar', 'Crear', 'Editar', 'Ver detalle', 'Filtrar', 'Cambiar estado'],
  Roles: ['Buscar', 'Crear', 'Editar', 'Eliminar', 'Ver detalle', 'Cambiar estado'],
  'Mis pedidos': ['Subir comprobante', 'Buscar', 'Filtrar', 'Ver detalle', 'Ver comprobante'],
  Empleados: ['Ver detalle', 'Filtrar', 'Crear', 'Buscar', 'Editar', 'Cambiar estado'],
  Clientes: ['Filtrar', 'Ver detalle', 'Crear', 'Buscar', 'Editar'],
  Notificaciones: ['Ver notificaciones'],
})

const CONSULTA = ['Buscar', 'Filtrar', 'Ver detalle']

// Los 4 roles del sistema (scripts 03 y 08). El Gerente tiene todo menos "Mis pedidos".
export const PERMISOS_ROLES_SISTEMA = Object.freeze({
  Gerente: Object.fromEntries(Object.entries(CATALOGO_PERMISOS).filter(([modulo]) => modulo !== 'Mis pedidos')),
  Vendedor: {
    Insumos: CONSULTA,
    Proveedores: CONSULTA,
    Compras: CONSULTA,
    Productos: CONSULTA,
    Producción: CONSULTA,
    Clientes: [...CONSULTA, 'Crear', 'Editar'],
    Pedidos: [...CONSULTA, 'Ver abonos', 'Ver comprobante'],
    Ventas: ['Buscar', 'Crear venta', 'Filtrar', 'Registrar captura de pago', 'Ver comprobante', 'Cambiar estado'],
    Notificaciones: ['Ver notificaciones'],
  },
  Panadero: {
    Producción: [...CONSULTA, 'Cambiar estado'],
    Notificaciones: ['Ver notificaciones'],
  },
  Cliente: {
    'Mis pedidos': ['Buscar', 'Filtrar', 'Ver detalle', 'Ver comprobante', 'Subir comprobante'],
  },
})

export const ROL_GERENTE = 'Gerente'

// permisos: { modulo: [acciones] }
export const tienePermiso = (permisos, modulo, accion) => Boolean(permisos?.[modulo]?.includes(accion))
