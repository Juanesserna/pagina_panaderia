-- =====================================================================
-- 08 · Permiso "Cambiar estado" en todos los módulos que tienen estado
-- Para la base que ya tiene 01 a 07 ejecutados.
--
-- Cambiar el estado es un permiso aparte de ver el listado: por ejemplo, el
-- Vendedor ve las compras pero no puede cambiarles el estado.
--
-- Módulos con estado y su permiso:
--   · Ya lo tenían: Producción, Insumos, Compras, Proveedores, Categorías,
--     Productos, Usuarios, Roles (02) y Pedidos (03).
--   · Se agrega aquí:
--       Ventas    → pendiente, pago parcial, en proceso, completado.
--                   Anular sigue siendo un permiso aparte, solo del Gerente.
--       Empleados → activo / inactivo (columna estado del script 03).
--   · Sin estado, no aplica: Dashboard, Clientes (se activa o desactiva su
--     usuario), Notificaciones y Mis pedidos.
--
-- Quién lo recibe: el Gerente, los dos. El Vendedor, el de Ventas (tiene todo
-- Ventas menos anular). Nadie más.
-- Total de permisos: 87 → 89.
--
-- Se puede correr más de una vez sin duplicar nada.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

INSERT INTO tb_permisos (modulo, descripcion)
SELECT v.modulo, 'Cambiar estado'
FROM (VALUES ('Ventas'), ('Empleados')) AS v(modulo)
WHERE NOT EXISTS (
    SELECT 1 FROM tb_permisos p WHERE p.modulo = v.modulo AND p.descripcion = 'Cambiar estado'
);

INSERT INTO tb_roles_permisos (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM (VALUES ('Gerente', 'Ventas'), ('Gerente', 'Empleados'), ('Vendedor', 'Ventas')) AS v(rol, modulo)
JOIN tb_roles    r ON r.nombre = v.rol
JOIN tb_permisos p ON p.modulo = v.modulo AND p.descripcion = 'Cambiar estado'
WHERE NOT EXISTS (
    SELECT 1 FROM tb_roles_permisos rp WHERE rp.id_rol = r.id_rol AND rp.id_permiso = p.id_permiso
);

-- Comprobación: 89 permisos; Gerente 84, Vendedor 32, Panadero 5, Cliente 5
DO $$
DECLARE
    v_total    integer := (SELECT count(*) FROM tb_permisos);
    v_gerente  integer := (SELECT count(*) FROM tb_roles_permisos rp JOIN tb_roles r USING (id_rol) WHERE r.nombre = 'Gerente');
    v_vendedor integer := (SELECT count(*) FROM tb_roles_permisos rp JOIN tb_roles r USING (id_rol) WHERE r.nombre = 'Vendedor');
BEGIN
    IF v_total <> 89 OR v_gerente <> 84 OR v_vendedor <> 32 THEN
        RAISE EXCEPTION 'Se esperaban 89 permisos, Gerente 84 y Vendedor 32; hay %, % y %',
            v_total, v_gerente, v_vendedor;
    END IF;
END $$;

COMMIT;
