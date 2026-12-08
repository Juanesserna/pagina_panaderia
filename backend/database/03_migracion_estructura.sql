-- =====================================================================
-- Al Horno · Migración de estructura (PostgreSQL / Supabase)
-- Ejecutar una sola vez sobre la base que ya tiene 01_esquema.sql y
-- 02_datos_iniciales.sql. Después: 04, 05 y 06.
--
-- Recoge lo acordado el 2026-12-06:
--   · Documento «Definición de las ocho tablas» (usuarios, clientes, empleados,
--     tokens y consentimientos; referencias en ventas y órdenes).
--   · Permisos: módulos Clientes, Empleados, Notificaciones y Mis pedidos, y
--     los permisos de cada rol (validados con el cliente el 2026-12-08).
--   · Franjas de producción con sus horas (2026-12-08). Las reglas de unidades
--     (stock en kg, L y und; fichas en g, ml y und) van en 06_triggers_productos.sql.
--   · estado de insumos y productos en boolean (true = activo).
--   · Tipos de notificación validados (CHECK de tb_notificaciones.tipo).
--   · Un usuario es cliente o empleado, nunca ambos (trigger).
--
-- Conserva los datos: los documentos que hoy son el id de clientes y
-- empleados pasan a numero_documento, y las ventas y órdenes se reenlazan
-- al nuevo id numérico por ese documento.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1. tb_usuarios: contraseña opcional durante el alta y estado inicial inactivo
--    Pendiente de configurar = inactivo sin contraseña · activo = con contraseña
--    · inactivo = con contraseña. Activo sin contraseña no se permite.
-- ---------------------------------------------------------------------
ALTER TABLE tb_usuarios ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE tb_usuarios ALTER COLUMN estado SET DEFAULT false;
ALTER TABLE tb_usuarios
  ADD CONSTRAINT ck_usuarios_activo_con_clave CHECK (NOT estado OR password_hash IS NOT NULL);

-- Email único sin distinguir mayúsculas
ALTER TABLE tb_usuarios DROP CONSTRAINT tb_usuarios_email_key;
CREATE UNIQUE INDEX ux_usuarios_email ON tb_usuarios (lower(email));

-- ---------------------------------------------------------------------
-- 2. tb_clientes: id numérico; el documento pasa a numero_documento
-- ---------------------------------------------------------------------
ALTER TABLE tb_ventas DROP CONSTRAINT tb_ventas_id_cliente_fkey;

ALTER TABLE tb_clientes DROP CONSTRAINT tb_clientes_pkey;
ALTER TABLE tb_clientes RENAME COLUMN id_cliente TO numero_documento;
ALTER TABLE tb_clientes ADD COLUMN id_cliente integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
ALTER TABLE tb_clientes ADD CONSTRAINT ux_clientes_documento UNIQUE (tipo_documento, numero_documento);
ALTER TABLE tb_clientes DROP COLUMN registrado;   -- se calcula: id_usuario IS NOT NULL
-- Un solo cliente genérico (tipo NN, documento 'NN')
CREATE UNIQUE INDEX ux_clientes_generico ON tb_clientes (tipo_documento) WHERE tipo_documento = 'NN';

-- Id del cliente genérico, para el valor por defecto de las ventas
CREATE FUNCTION fn_id_cliente_generico() RETURNS integer AS $$
    SELECT id_cliente FROM tb_clientes WHERE tipo_documento = 'NN';
$$ LANGUAGE sql STABLE;

-- tb_ventas.id_cliente: de documento (texto) al nuevo id numérico
ALTER TABLE tb_ventas ADD COLUMN id_cliente_nuevo integer;
UPDATE tb_ventas v SET id_cliente_nuevo = c.id_cliente
FROM tb_clientes c WHERE c.numero_documento = v.id_cliente;
ALTER TABLE tb_ventas DROP COLUMN id_cliente;            -- también elimina ix_ventas_cliente
ALTER TABLE tb_ventas RENAME COLUMN id_cliente_nuevo TO id_cliente;
ALTER TABLE tb_ventas ALTER COLUMN id_cliente SET DEFAULT fn_id_cliente_generico();
ALTER TABLE tb_ventas ALTER COLUMN id_cliente SET NOT NULL;
ALTER TABLE tb_ventas
  ADD CONSTRAINT fk_ventas_cliente FOREIGN KEY (id_cliente) REFERENCES tb_clientes (id_cliente);
CREATE INDEX ix_ventas_cliente ON tb_ventas (id_cliente);

-- ---------------------------------------------------------------------
-- 3. tb_empleados: id numérico, teléfono obligatorio, estado y sin horario
--    (estado false = empleado retirado)
-- ---------------------------------------------------------------------
ALTER TABLE tb_ventas       DROP CONSTRAINT tb_ventas_id_empleado_fkey;
ALTER TABLE tb_ordenes_prod DROP CONSTRAINT tb_ordenes_prod_id_empleado_fkey;
ALTER TABLE tb_ordenes_prod DROP CONSTRAINT tb_ordenes_prod_id_empleado_encargado_fkey;

ALTER TABLE tb_empleados DROP CONSTRAINT tb_empleados_pkey;
ALTER TABLE tb_empleados RENAME COLUMN id_empleado TO numero_documento;
ALTER TABLE tb_empleados ADD COLUMN id_empleado integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
ALTER TABLE tb_empleados ADD CONSTRAINT ux_empleados_documento UNIQUE (tipo_documento, numero_documento);
ALTER TABLE tb_empleados ALTER COLUMN telefono SET NOT NULL;   -- falla si algún empleado no tiene teléfono
ALTER TABLE tb_empleados ADD COLUMN estado boolean NOT NULL DEFAULT true;
ALTER TABLE tb_empleados DROP COLUMN horario;

-- tb_ventas.id_empleado
ALTER TABLE tb_ventas ADD COLUMN id_empleado_nuevo integer;
UPDATE tb_ventas v SET id_empleado_nuevo = e.id_empleado
FROM tb_empleados e WHERE e.numero_documento = v.id_empleado;
ALTER TABLE tb_ventas DROP COLUMN id_empleado;
ALTER TABLE tb_ventas RENAME COLUMN id_empleado_nuevo TO id_empleado;   -- vacío en ventas por página
ALTER TABLE tb_ventas
  ADD CONSTRAINT fk_ventas_empleado FOREIGN KEY (id_empleado) REFERENCES tb_empleados (id_empleado);

-- tb_ordenes_prod.id_empleado (quien la genera) e id_empleado_encargado (panadero)
ALTER TABLE tb_ordenes_prod ADD COLUMN id_empleado_nuevo integer;
ALTER TABLE tb_ordenes_prod ADD COLUMN id_encargado_nuevo integer;
UPDATE tb_ordenes_prod o SET id_empleado_nuevo = e.id_empleado
FROM tb_empleados e WHERE e.numero_documento = o.id_empleado;
UPDATE tb_ordenes_prod o SET id_encargado_nuevo = e.id_empleado
FROM tb_empleados e WHERE e.numero_documento = o.id_empleado_encargado;
ALTER TABLE tb_ordenes_prod DROP COLUMN id_empleado;             -- también elimina su CHECK
ALTER TABLE tb_ordenes_prod DROP COLUMN id_empleado_encargado;
ALTER TABLE tb_ordenes_prod RENAME COLUMN id_empleado_nuevo  TO id_empleado;
ALTER TABLE tb_ordenes_prod RENAME COLUMN id_encargado_nuevo TO id_empleado_encargado;
ALTER TABLE tb_ordenes_prod
  ADD CONSTRAINT fk_ordenes_empleado  FOREIGN KEY (id_empleado)           REFERENCES tb_empleados (id_empleado),
  ADD CONSTRAINT fk_ordenes_encargado FOREIGN KEY (id_empleado_encargado) REFERENCES tb_empleados (id_empleado),
  ADD CONSTRAINT ck_ordenes_generador CHECK (automatica OR id_empleado IS NOT NULL);

-- ---------------------------------------------------------------------
-- 4. Un usuario pertenece a un cliente o a un empleado, nunca a ambos
-- ---------------------------------------------------------------------
CREATE FUNCTION fn_usuario_un_perfil() RETURNS trigger AS $$
BEGIN
    IF NEW.id_usuario IS NULL THEN
        RETURN NEW;
    END IF;
    IF TG_TABLE_NAME = 'tb_clientes'
       AND EXISTS (SELECT 1 FROM tb_empleados WHERE id_usuario = NEW.id_usuario) THEN
        RAISE EXCEPTION 'El usuario % ya pertenece a un empleado; no puede ser también cliente', NEW.id_usuario;
    END IF;
    IF TG_TABLE_NAME = 'tb_empleados'
       AND EXISTS (SELECT 1 FROM tb_clientes WHERE id_usuario = NEW.id_usuario) THEN
        RAISE EXCEPTION 'El usuario % ya pertenece a un cliente; no puede ser también empleado', NEW.id_usuario;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_clientes_un_perfil
    BEFORE INSERT OR UPDATE OF id_usuario ON tb_clientes
    FOR EACH ROW EXECUTE FUNCTION fn_usuario_un_perfil();
CREATE TRIGGER trg_empleados_un_perfil
    BEFORE INSERT OR UPDATE OF id_usuario ON tb_empleados
    FOR EACH ROW EXECUTE FUNCTION fn_usuario_un_perfil();

-- ---------------------------------------------------------------------
-- 5. Tablas nuevas: tokens (recuperación e invitación) y consentimientos
-- ---------------------------------------------------------------------
-- Códigos de recuperación e invitaciones: caducan, son de un solo uso y se
-- pueden revocar. Solo se guarda el hash, nunca el código.
CREATE TABLE tb_tokens_autenticacion (
  id_token         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_usuario       integer      NOT NULL REFERENCES tb_usuarios (id_usuario),
  token_hash       varchar(255) NOT NULL,
  tipo             varchar(30)  NOT NULL CHECK (tipo IN ('recuperacion', 'invitacion')),
  fecha_creacion   timestamptz  NOT NULL DEFAULT now(),
  fecha_expiracion timestamptz  NOT NULL,
  fecha_uso        timestamptz,
  fecha_revocacion timestamptz,
  intentos         integer      NOT NULL DEFAULT 0 CHECK (intentos >= 0),
  CHECK (fecha_expiracion > fecha_creacion)
);
CREATE INDEX ix_tokens_usuario ON tb_tokens_autenticacion (id_usuario, tipo);

-- Cada aceptación de términos o de la política de privacidad, con su versión.
-- No se sobrescribe: una fila por aceptación.
CREATE TABLE tb_consentimientos (
  id_consentimiento integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_usuario        integer     NOT NULL REFERENCES tb_usuarios (id_usuario),
  tipo              varchar(30) NOT NULL CHECK (tipo IN ('terminos_condiciones', 'politica_privacidad')),
  version           varchar(20) NOT NULL,
  fecha_aceptacion  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_consentimientos_usuario ON tb_consentimientos (id_usuario);

ALTER TABLE tb_tokens_autenticacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_consentimientos      ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------
-- 6. estado de insumos y productos: texto → boolean (true = activo).
--    Agotado y stock bajo no se guardan: se calculan con el stock.
-- ---------------------------------------------------------------------
ALTER TABLE tb_insumo DROP CONSTRAINT tb_insumo_estado_check;
ALTER TABLE tb_insumo ALTER COLUMN estado DROP DEFAULT;
ALTER TABLE tb_insumo ALTER COLUMN estado TYPE boolean USING estado = 'activo';
ALTER TABLE tb_insumo ALTER COLUMN estado SET DEFAULT true;

ALTER TABLE tb_producto DROP CONSTRAINT tb_producto_estado_check;
ALTER TABLE tb_producto ALTER COLUMN estado DROP DEFAULT;
ALTER TABLE tb_producto ALTER COLUMN estado TYPE boolean USING estado = 'activo';
ALTER TABLE tb_producto ALTER COLUMN estado SET DEFAULT true;

-- ---------------------------------------------------------------------
-- 7. Tipos de notificación (validados el 2026-12-03)
--    NUEVA_VENTA: solo compras de la página · COMPROBANTE_PAGO: solo si lo
--    sube el cliente · ORDEN_CREADA: órdenes de pedidos y automáticas ·
--    ORDEN_TERMINADA: todas.
-- ---------------------------------------------------------------------
ALTER TABLE tb_notificaciones ALTER COLUMN tipo SET NOT NULL;
ALTER TABLE tb_notificaciones
  ADD CONSTRAINT ck_notificaciones_tipo CHECK (tipo IN (
    'STOCK_BAJO', 'AGOTADO', 'LOTE_POR_VENCER', 'LOTE_VENCIDO',
    'NUEVA_VENTA', 'COMPROBANTE_PAGO', 'ORDEN_CREADA', 'ORDEN_TERMINADA'));

-- ---------------------------------------------------------------------
-- 8. Permisos (validados con el cliente el 2026-12-08)
--    a) Acciones nuevas: Clientes, Empleados, Notificaciones, Mis pedidos
--       y las que faltaban en Ventas y Pedidos.
--    b) Se rehacen los permisos de los 4 roles del sistema.
-- ---------------------------------------------------------------------
INSERT INTO tb_permisos (modulo, descripcion)
SELECT v.modulo, v.accion
FROM (VALUES
    ('Clientes', 'Buscar'), ('Clientes', 'Crear'), ('Clientes', 'Editar'),
    ('Clientes', 'Ver detalle'), ('Clientes', 'Filtrar'),
    ('Empleados', 'Buscar'), ('Empleados', 'Crear'), ('Empleados', 'Editar'),
    ('Empleados', 'Ver detalle'), ('Empleados', 'Filtrar'),
    ('Ventas', 'Anular venta'),
    ('Pedidos', 'Ver detalle'), ('Pedidos', 'Ver abonos'), ('Pedidos', 'Cambiar estado'),
    ('Pedidos', 'Generar orden de producción'),
    ('Notificaciones', 'Ver notificaciones'),
    ('Mis pedidos', 'Buscar'), ('Mis pedidos', 'Filtrar'), ('Mis pedidos', 'Ver detalle'),
    ('Mis pedidos', 'Ver comprobante'), ('Mis pedidos', 'Subir comprobante')
) AS v(modulo, accion)
WHERE NOT EXISTS (SELECT 1 FROM tb_permisos p WHERE p.modulo = v.modulo AND p.descripcion = v.accion);

DELETE FROM tb_roles_permisos rp
USING tb_roles r
WHERE r.id_rol = rp.id_rol AND r.nombre IN ('Gerente', 'Vendedor', 'Panadero', 'Cliente');

-- Gerente: todo, menos "Mis pedidos" (es la vista del cliente con sus compras)
INSERT INTO tb_roles_permisos (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM tb_roles r CROSS JOIN tb_permisos p
WHERE r.nombre = 'Gerente' AND p.modulo <> 'Mis pedidos';

-- Vendedor, Panadero y Cliente: solo las acciones de esta lista.
-- El Vendedor consulta (sin crear, editar ni cambiar estados) Insumos, Proveedores,
-- Compras, Productos y Producción; en Clientes además crea y edita; en Pedidos
-- consulta abonos y comprobantes (sin registrar abonos ni cambiar estado); en
-- Ventas tiene todo menos anular (lo hace el Gerente con su contraseña).
-- El Panadero solo ve Producción y cambia el estado de las órdenes.
INSERT INTO tb_roles_permisos (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM (VALUES
    ('Vendedor', 'Insumos',        ARRAY['Buscar', 'Filtrar', 'Ver detalle']),
    ('Vendedor', 'Proveedores',    ARRAY['Buscar', 'Filtrar', 'Ver detalle']),
    ('Vendedor', 'Compras',        ARRAY['Buscar', 'Filtrar', 'Ver detalle']),
    ('Vendedor', 'Productos',      ARRAY['Buscar', 'Filtrar', 'Ver detalle']),
    ('Vendedor', 'Producción',     ARRAY['Buscar', 'Filtrar', 'Ver detalle']),
    ('Vendedor', 'Clientes',       ARRAY['Buscar', 'Filtrar', 'Ver detalle', 'Crear', 'Editar']),
    ('Vendedor', 'Pedidos',        ARRAY['Buscar', 'Filtrar', 'Ver detalle', 'Ver abonos', 'Ver comprobante']),
    ('Vendedor', 'Ventas',         ARRAY['Buscar', 'Crear venta', 'Filtrar', 'Registrar captura de pago', 'Ver comprobante']),
    ('Vendedor', 'Notificaciones', ARRAY['Ver notificaciones']),
    ('Panadero', 'Producción',     ARRAY['Buscar', 'Filtrar', 'Ver detalle', 'Cambiar estado']),
    ('Panadero', 'Notificaciones', ARRAY['Ver notificaciones']),
    ('Cliente',  'Mis pedidos',    ARRAY['Buscar', 'Filtrar', 'Ver detalle', 'Ver comprobante', 'Subir comprobante'])
) AS v(rol, modulo, acciones)
JOIN tb_roles    r ON r.nombre = v.rol
JOIN tb_permisos p ON p.modulo = v.modulo AND p.descripcion = ANY (v.acciones);

-- Cada acción de la lista debe existir (si no, hay un error de escritura arriba)
DO $$
BEGIN
    IF (SELECT count(*) FROM tb_roles_permisos rp JOIN tb_roles r ON r.id_rol = rp.id_rol
        WHERE r.nombre IN ('Vendedor', 'Panadero', 'Cliente')) <> 41 THEN
        RAISE EXCEPTION 'Los permisos de Vendedor, Panadero y Cliente no suman 41: revisar los nombres';
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 9. Franjas de producción (validadas el 2026-12-08)
--    Mañana 6:00 · Media mañana 10:00 · Tarde 13:00 · Atardecer 16:00 · Noche 18:00
--    "Media tarde" pasa a llamarse "Atardecer" (conserva sus productos).
-- ---------------------------------------------------------------------
UPDATE tb_horario SET descripcion = 'Atardecer' WHERE descripcion = 'Media tarde';

UPDATE tb_horario h
SET hora_inicio = v.hora::time
FROM (VALUES ('Mañana', '06:00'), ('Media mañana', '10:00'), ('Tarde', '13:00'),
             ('Atardecer', '16:00'), ('Noche', '18:00')) AS v(descripcion, hora)
WHERE h.descripcion = v.descripcion;

COMMIT;
