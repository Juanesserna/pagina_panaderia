-- =====================================================================
-- Al Horno · Datos iniciales (ejecutar después de 01_esquema.sql)
-- Solo valores fijos del sistema: roles, permisos, unidades, franjas y el
-- cliente genérico. Los datos del negocio se crean desde la aplicación.
-- =====================================================================

BEGIN;

-- Roles del sistema (los mismos del módulo Roles)
INSERT INTO tb_roles (nombre) VALUES
  ('Gerente'), ('Panadero'), ('Cliente'), ('Vendedor');

-- Permisos: módulo + acción (los mismos del módulo Roles)
INSERT INTO tb_permisos (modulo, descripcion) VALUES
  ('Dashboard', 'Filtrar por fecha'),
  ('Dashboard', 'Exportar reportes'),
  ('Ventas', 'Buscar'),
  ('Ventas', 'Crear venta'),
  ('Ventas', 'Filtrar'),
  ('Ventas', 'Registrar captura de pago'),
  ('Ventas', 'Ver comprobante'),
  ('Pedidos', 'Buscar'),
  ('Pedidos', 'Crear pedido'),
  ('Pedidos', 'Filtrar'),
  ('Pedidos', 'Registrar abonos'),
  ('Pedidos', 'Ver comprobante'),
  ('Producción', 'Buscar'),
  ('Producción', 'Crear'),
  ('Producción', 'Editar'),
  ('Producción', 'Eliminar'),
  ('Producción', 'Filtrar'),
  ('Producción', 'Ver detalle'),
  ('Producción', 'Cambiar estado'),
  ('Insumos', 'Buscar'),
  ('Insumos', 'Crear'),
  ('Insumos', 'Editar'),
  ('Insumos', 'Eliminar'),
  ('Insumos', 'Ver detalle'),
  ('Insumos', 'Filtrar'),
  ('Insumos', 'Cambiar estado'),
  ('Compras', 'Buscar'),
  ('Compras', 'Crear'),
  ('Compras', 'Editar'),
  ('Compras', 'Eliminar'),
  ('Compras', 'Ver detalle'),
  ('Compras', 'Filtrar'),
  ('Compras', 'Cambiar estado'),
  ('Proveedores', 'Buscar'),
  ('Proveedores', 'Crear'),
  ('Proveedores', 'Editar'),
  ('Proveedores', 'Eliminar'),
  ('Proveedores', 'Ver detalle'),
  ('Proveedores', 'Filtrar'),
  ('Proveedores', 'Cambiar estado'),
  ('Categorías', 'Buscar'),
  ('Categorías', 'Crear'),
  ('Categorías', 'Editar'),
  ('Categorías', 'Eliminar'),
  ('Categorías', 'Ver detalle'),
  ('Categorías', 'Filtrar'),
  ('Categorías', 'Cambiar estado'),
  ('Productos', 'Buscar'),
  ('Productos', 'Crear'),
  ('Productos', 'Editar'),
  ('Productos', 'Eliminar'),
  ('Productos', 'Ver detalle'),
  ('Productos', 'Filtrar'),
  ('Productos', 'Cambiar estado'),
  ('Usuarios', 'Buscar'),
  ('Usuarios', 'Crear'),
  ('Usuarios', 'Editar'),
  ('Usuarios', 'Ver detalle'),
  ('Usuarios', 'Filtrar'),
  ('Usuarios', 'Cambiar estado'),
  ('Roles', 'Buscar'),
  ('Roles', 'Crear'),
  ('Roles', 'Editar'),
  ('Roles', 'Eliminar'),
  ('Roles', 'Ver detalle'),
  ('Roles', 'Cambiar estado');

-- Cada rol recibe todas las acciones de sus módulos
INSERT INTO tb_roles_permisos (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM tb_roles r
JOIN tb_permisos p ON p.modulo = ANY (
  CASE r.nombre
    WHEN 'Gerente'  THEN ARRAY['Dashboard', 'Ventas', 'Pedidos', 'Producción', 'Insumos', 'Compras',
                               'Proveedores', 'Categorías', 'Productos', 'Usuarios', 'Roles']
    WHEN 'Panadero' THEN ARRAY['Dashboard', 'Insumos', 'Producción']
    WHEN 'Cliente'  THEN ARRAY['Dashboard', 'Ventas']
    WHEN 'Vendedor' THEN ARRAY['Dashboard', 'Productos', 'Ventas']
  END
);

-- Unidades de medida (lista fija)
INSERT INTO tb_unidad_medida (nombre, abreviatura) VALUES
  ('Kilogramo', 'kg'),
  ('Gramo', 'g'),
  ('Litro', 'L'),
  ('Mililitro', 'ml'),
  ('Unidad', 'und');

-- Franjas de producción. Ajustar las horas si cambian.
INSERT INTO tb_horario (descripcion, hora_inicio) VALUES
  ('Mañana', '06:00'),
  ('Media mañana', '09:00'),
  ('Tarde', '12:00'),
  ('Media tarde', '15:00'),
  ('Noche', '18:00');

-- Cliente genérico para ventas sin documento
INSERT INTO tb_clientes (id_cliente, nombre, tipo_documento)
VALUES ('NN', 'Cliente no identificado', 'NN');

-- El usuario administrador NO va aquí: su contraseña debe guardarse cifrada
-- con bcrypt. Lo crea el backend al iniciar (SEED_ADMIN_EMAIL y
-- SEED_ADMIN_PASSWORD del .env).

COMMIT;
