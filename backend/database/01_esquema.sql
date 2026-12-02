-- =====================================================================
-- Al Horno · Esquema de la base de datos (PostgreSQL / Supabase)
-- Fuente: diagrama «Base de Datos Panadería» (parte NUEVO) en Miro.
--
-- Convenciones:
--   · Nombres en minúscula, con guion bajo y sin tildes.
--   · Ids numéricos autogenerados, salvo clientes y empleados: su id es el
--     número de documento y se guarda como texto (admite pasaportes).
--   · Tablas intermedias y de detalle: PK compuesta, salvo tb_detalle_fichas.
--   · Fechas con hora en timestamptz (instante exacto, se guarda en UTC).
--     La conversión a hora de Colombia (UTC-5) se hace al mostrarlas.
--   · Dinero en numeric(12,2); cantidades de insumos en numeric(12,3).
--   · Lo que se calcula no se guarda: merma, stock de insumos (suma de lotes),
--     total de una venta, porcentaje pagado, inicio planificado y retraso.
--
-- Ejecutar una sola vez sobre una base vacía (SQL Editor de Supabase o psql).
-- Después, 02_datos_iniciales.sql.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Seguridad: roles, permisos y usuarios
-- ---------------------------------------------------------------------

CREATE TABLE tb_roles (
  id_rol      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre      varchar(40) NOT NULL UNIQUE,
  estado      boolean     NOT NULL DEFAULT true
);

CREATE TABLE tb_permisos (
  id_permiso  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  modulo      varchar(40) NOT NULL,
  descripcion varchar(80) NOT NULL,
  UNIQUE (modulo, descripcion)
);

CREATE TABLE tb_roles_permisos (
  id_rol      integer NOT NULL REFERENCES tb_roles (id_rol) ON DELETE CASCADE,
  id_permiso  integer NOT NULL REFERENCES tb_permisos (id_permiso) ON DELETE CASCADE,
  PRIMARY KEY (id_rol, id_permiso)
);

CREATE TABLE tb_usuarios (
  id_usuario    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         varchar(120) NOT NULL UNIQUE,
  password_hash varchar(100) NOT NULL,            -- bcrypt, nunca la contraseña
  estado        boolean      NOT NULL DEFAULT true,
  id_rol        integer      NOT NULL REFERENCES tb_roles (id_rol)
);

-- ---------------------------------------------------------------------
-- 2. Personas (el id es el número de documento)
--    Tipos: CC = cédula de ciudadanía · TI = tarjeta de identidad ·
--    CE = cédula de extranjería · NIT · PAS = pasaporte ·
--    PPT = Permiso por Protección Temporal · NN = cliente genérico.
--    Los empleados solo pueden tener CC, CE o PPT.
-- ---------------------------------------------------------------------

CREATE TABLE tb_clientes (
  id_cliente     varchar(20)  PRIMARY KEY,         -- documento; 'NN' = cliente genérico
  nombre         varchar(120) NOT NULL,
  tipo_documento varchar(3)   NOT NULL CHECK (tipo_documento IN ('CC', 'TI', 'CE', 'NIT', 'PAS', 'PPT', 'NN')),
  registrado     boolean      NOT NULL DEFAULT false,
  id_usuario     integer      UNIQUE REFERENCES tb_usuarios (id_usuario) ON DELETE SET NULL
);

CREATE TABLE tb_empleados (
  id_empleado    varchar(20)  PRIMARY KEY,         -- documento
  nombre         varchar(120) NOT NULL,
  tipo_documento varchar(3)   NOT NULL CHECK (tipo_documento IN ('CC', 'CE', 'PPT')),
  telefono       varchar(20),
  horario        varchar(100),                     -- solo de contexto
  id_usuario     integer      UNIQUE REFERENCES tb_usuarios (id_usuario) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------
-- 3. Catálogos
-- ---------------------------------------------------------------------

CREATE TABLE tb_categorias (
  id_categoria integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre       varchar(60) NOT NULL UNIQUE,
  tipo         varchar(10) NOT NULL CHECK (tipo IN ('producto', 'insumo', 'ambos')),
  estado       boolean     NOT NULL DEFAULT true,
  url_imagen   text
);

CREATE TABLE tb_unidad_medida (
  id_unidad_medida integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre           varchar(30) NOT NULL UNIQUE,
  abreviatura      varchar(5)  NOT NULL UNIQUE
);

-- Franjas de producción (filas fijas en 02_datos_iniciales.sql)
CREATE TABLE tb_horario (
  id_horario  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  descripcion varchar(30) NOT NULL UNIQUE,
  hora_inicio time        NOT NULL UNIQUE
);

-- ---------------------------------------------------------------------
-- 4. Inventario: proveedores, insumos y productos
-- ---------------------------------------------------------------------

CREATE TABLE tb_proveedor (
  id_proveedor    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre_empresa  varchar(120) NOT NULL,
  nit             varchar(20)  NOT NULL UNIQUE,
  email           varchar(120),
  telefono        varchar(20),
  direccion       varchar(150),
  nombre_contacto varchar(120),
  estado          boolean      NOT NULL DEFAULT true
);

CREATE TABLE tb_insumo (
  id_insumo        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre           varchar(120)  NOT NULL UNIQUE,
  stock_minimo     numeric(12,3) NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  costo_maximo     numeric(12,2) CHECK (costo_maximo >= 0),
  estado           varchar(10)   NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
  id_unidad_medida integer       NOT NULL REFERENCES tb_unidad_medida (id_unidad_medida),
  id_categoria     integer       NOT NULL REFERENCES tb_categorias (id_categoria)
);

CREATE TABLE tb_producto (
  id_producto           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre                varchar(120)  NOT NULL UNIQUE,
  precio                numeric(12,2) NOT NULL CHECK (precio >= 0),
  stock_actual          integer       NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
  stock_minimo          integer       NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  min_produccion        integer       NOT NULL DEFAULT 1 CHECK (min_produccion > 0),
  max_produccion        integer       NOT NULL DEFAULT 1 CHECK (max_produccion > 0),
  estado                varchar(10)   NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
  tipo                  varchar(10)   NOT NULL DEFAULT 'terminado' CHECK (tipo IN ('terminado', 'intermedio')),
  vendible              boolean       NOT NULL DEFAULT true,
  requiere_produccion   boolean       NOT NULL DEFAULT true,
  tiempo_produccion     integer       CHECK (tiempo_produccion > 0),   -- minutos por unidad
  produccion_automatica boolean       NOT NULL DEFAULT false,
  url_imagen            text,
  id_categoria          integer       NOT NULL REFERENCES tb_categorias (id_categoria),
  id_unidad_medida      integer       NOT NULL REFERENCES tb_unidad_medida (id_unidad_medida),
  CHECK (min_produccion <= max_produccion),
  -- Un producto que se fabrica necesita su tiempo para planificar la fecha prevista
  CHECK (NOT requiere_produccion OR tiempo_produccion IS NOT NULL)
);

-- Ficha técnica: cada fila usa un insumo O un producto intermedio (nunca ambos)
CREATE TABLE tb_detalle_fichas (
  id_detalle_ficha       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_producto            integer       NOT NULL REFERENCES tb_producto (id_producto) ON DELETE CASCADE,
  id_insumo              integer       REFERENCES tb_insumo (id_insumo),
  id_producto_componente integer       REFERENCES tb_producto (id_producto),
  cantidad               numeric(12,3) NOT NULL CHECK (cantidad > 0),
  id_unidad_medida       integer       NOT NULL REFERENCES tb_unidad_medida (id_unidad_medida),
  CHECK (num_nonnulls(id_insumo, id_producto_componente) = 1),
  CHECK (id_producto_componente IS DISTINCT FROM id_producto)
);
CREATE UNIQUE INDEX ux_fichas_insumo     ON tb_detalle_fichas (id_producto, id_insumo) WHERE id_insumo IS NOT NULL;
CREATE UNIQUE INDEX ux_fichas_componente ON tb_detalle_fichas (id_producto, id_producto_componente) WHERE id_producto_componente IS NOT NULL;

-- Franjas en las que se genera la orden automática de un producto
CREATE TABLE tb_producto_horario (
  id_producto integer NOT NULL REFERENCES tb_producto (id_producto) ON DELETE CASCADE,
  id_horario  integer NOT NULL REFERENCES tb_horario (id_horario),
  PRIMARY KEY (id_producto, id_horario)
);

-- ---------------------------------------------------------------------
-- 5. Compras y lotes
-- ---------------------------------------------------------------------

CREATE TABLE tb_compras (
  id_compra         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha_solicitud   timestamptz   NOT NULL DEFAULT now(),
  numero_factura    varchar(40)   NOT NULL,
  fecha_factura     date          NOT NULL,
  hora_factura      time,
  iva_total         numeric(12,2) NOT NULL DEFAULT 0 CHECK (iva_total >= 0),   -- suma del IVA de cada insumo
  descuento_general numeric(5,2)  NOT NULL DEFAULT 0 CHECK (descuento_general BETWEEN 0 AND 100),  -- %
  estado            varchar(10)   NOT NULL DEFAULT 'registrada' CHECK (estado IN ('registrada', 'anulada')),
  notas             text,
  id_proveedor      integer       NOT NULL REFERENCES tb_proveedor (id_proveedor),
  UNIQUE (id_proveedor, numero_factura)
);

CREATE TABLE tb_detalle_compra (
  id_detalle_compra integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_compra         integer       NOT NULL REFERENCES tb_compras (id_compra) ON DELETE CASCADE,
  id_insumo         integer       NOT NULL REFERENCES tb_insumo (id_insumo),
  id_unidad_medida  integer       NOT NULL REFERENCES tb_unidad_medida (id_unidad_medida),
  cantidad_comprada numeric(12,3) NOT NULL CHECK (cantidad_comprada > 0),
  valor_unitario    numeric(12,2) NOT NULL CHECK (valor_unitario >= 0),
  iva_insumo        numeric(12,2) NOT NULL DEFAULT 0 CHECK (iva_insumo >= 0),               -- valor en pesos
  descuento_insumo  numeric(5,2)  NOT NULL DEFAULT 0 CHECK (descuento_insumo BETWEEN 0 AND 100)  -- %
);

-- El stock de un insumo es la suma de cantidad_disponible de sus lotes
CREATE TABLE tb_lote (
  id_lote             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_detalle_compra   integer       NOT NULL UNIQUE REFERENCES tb_detalle_compra (id_detalle_compra) ON DELETE CASCADE,
  cantidad_disponible numeric(12,3) NOT NULL CHECK (cantidad_disponible >= 0),
  fecha_vencimiento   date
);

-- ---------------------------------------------------------------------
-- 6. Ventas y pedidos (un pedido es una venta con canal 'encargo')
-- ---------------------------------------------------------------------

CREATE TABLE tb_ventas (
  id_venta            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha               timestamptz NOT NULL DEFAULT now(),
  fecha_entrega       timestamptz,
  estado              varchar(15) NOT NULL DEFAULT 'pendiente'
                        CHECK (estado IN ('pendiente', 'pago parcial', 'en proceso', 'completado', 'anulado')),
  id_cliente          varchar(20) NOT NULL DEFAULT 'NN' REFERENCES tb_clientes (id_cliente),
  id_empleado         varchar(20) REFERENCES tb_empleados (id_empleado),   -- vacío en ventas por página
  metodo_pago         varchar(15) NOT NULL CHECK (metodo_pago IN ('efectivo', 'tarjeta', 'transferencia')),
  canal               varchar(10) NOT NULL CHECK (canal IN ('pagina', 'presencial', 'encargo')),
  pago_unico          boolean     NOT NULL DEFAULT true,   -- true: 1 captura del 100% · false: 2 de 50%
  url_comprobante_1   text,                                -- URL en Supabase Storage
  fecha_comprobante_1 timestamptz,
  url_comprobante_2   text,
  fecha_comprobante_2 timestamptz,
  -- Todo pedido tiene entrega; las ventas, no
  CHECK ((canal = 'encargo') = (fecha_entrega IS NOT NULL)),
  -- Cada captura con su fecha, y la segunda solo en pago dividido
  CHECK ((url_comprobante_1 IS NULL) = (fecha_comprobante_1 IS NULL)),
  CHECK ((url_comprobante_2 IS NULL) = (fecha_comprobante_2 IS NULL)),
  CHECK (url_comprobante_2 IS NULL OR (NOT pago_unico AND url_comprobante_1 IS NOT NULL))
);

CREATE TABLE tb_ventas_detalle (
  id_venta        integer       NOT NULL REFERENCES tb_ventas (id_venta) ON DELETE CASCADE,
  id_producto     integer       NOT NULL REFERENCES tb_producto (id_producto),
  precio_unitario numeric(12,2) NOT NULL CHECK (precio_unitario >= 0),   -- precio al momento de vender
  cantidad        integer       NOT NULL CHECK (cantidad > 0),
  PRIMARY KEY (id_venta, id_producto)
);

-- ---------------------------------------------------------------------
-- 7. Producción
-- ---------------------------------------------------------------------

CREATE TABLE tb_ordenes_prod (
  id_orden              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_empleado           varchar(20) REFERENCES tb_empleados (id_empleado),   -- quien la genera; vacío si es automática
  id_empleado_encargado varchar(20) REFERENCES tb_empleados (id_empleado),   -- panadero a cargo
  automatica            boolean     NOT NULL DEFAULT false,
  fecha_solicitud       timestamptz NOT NULL DEFAULT now(),
  fecha_fabricacion     timestamptz,                                         -- al completarse
  fecha_prevista        timestamptz NOT NULL,
  fecha_estado          timestamptz NOT NULL DEFAULT now(),                  -- último cambio de estado
  CHECK (automatica OR id_empleado IS NOT NULL)
);

-- Estado por producto; el estado de la orden se calcula a partir de estos
CREATE TABLE tb_ordenes_detalle (
  id_orden            integer     NOT NULL REFERENCES tb_ordenes_prod (id_orden) ON DELETE CASCADE,
  id_producto         integer     NOT NULL REFERENCES tb_producto (id_producto),
  cantidad_solicitada integer     NOT NULL CHECK (cantidad_solicitada > 0),
  cantidad_producida  integer     CHECK (cantidad_producida >= 0),
  estado_actual       varchar(15) NOT NULL DEFAULT 'pendiente'
                        CHECK (estado_actual IN ('pendiente', 'en proceso', 'completado')),
  fecha_estado        timestamptz NOT NULL DEFAULT now(),
  id_unidad_medida    integer     NOT NULL REFERENCES tb_unidad_medida (id_unidad_medida),
  PRIMARY KEY (id_orden, id_producto),
  -- La cantidad producida se registra al completar el producto
  CHECK ((estado_actual = 'completado') = (cantidad_producida IS NOT NULL))
);

-- Estados que ha recorrido la orden; el último es su estado actual
CREATE TABLE tb_historial (
  id_historial integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_orden     integer     NOT NULL REFERENCES tb_ordenes_prod (id_orden) ON DELETE CASCADE,
  estado       varchar(15) NOT NULL CHECK (estado IN ('pendiente', 'en proceso', 'completado', 'cancelado')),
  fecha_estado timestamptz NOT NULL DEFAULT now()
);

-- Orden generada desde un pedido. Una orden pertenece a un solo pedido.
CREATE TABLE tb_pedidos_ordenes (
  id_venta integer NOT NULL REFERENCES tb_ventas (id_venta),
  id_orden integer NOT NULL UNIQUE REFERENCES tb_ordenes_prod (id_orden) ON DELETE CASCADE,
  PRIMARY KEY (id_venta, id_orden)
);

-- ---------------------------------------------------------------------
-- 8. Notificaciones
-- ---------------------------------------------------------------------

CREATE TABLE tb_notificaciones (
  id_notificacion integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_venta        integer     REFERENCES tb_ventas (id_venta) ON DELETE CASCADE,
  id_insumo       integer     REFERENCES tb_insumo (id_insumo) ON DELETE CASCADE,
  id_producto     integer     REFERENCES tb_producto (id_producto) ON DELETE CASCADE,
  id_orden        integer     REFERENCES tb_ordenes_prod (id_orden) ON DELETE CASCADE,
  id_compra       integer     REFERENCES tb_compras (id_compra) ON DELETE CASCADE,
  tipo            varchar(40),   -- PENDIENTE: definir la lista de valores y agregar su CHECK
  descripcion     text        NOT NULL,
  fecha           timestamptz NOT NULL DEFAULT now(),
  leida           boolean     NOT NULL DEFAULT false,
  -- Toda notificación apunta al menos a un registro
  CHECK (num_nonnulls(id_venta, id_insumo, id_producto, id_orden, id_compra) >= 1)
);

-- ---------------------------------------------------------------------
-- 9. Índices para las FK que más se consultan (PostgreSQL no los crea solo)
-- ---------------------------------------------------------------------

CREATE INDEX ix_usuarios_rol          ON tb_usuarios (id_rol);
CREATE INDEX ix_roles_permisos_perm   ON tb_roles_permisos (id_permiso);
CREATE INDEX ix_insumo_categoria      ON tb_insumo (id_categoria);
CREATE INDEX ix_producto_categoria    ON tb_producto (id_categoria);
CREATE INDEX ix_producto_horario_hor  ON tb_producto_horario (id_horario);
CREATE INDEX ix_compras_proveedor     ON tb_compras (id_proveedor);
CREATE INDEX ix_detalle_compra_compra ON tb_detalle_compra (id_compra);
CREATE INDEX ix_detalle_compra_insumo ON tb_detalle_compra (id_insumo);
CREATE INDEX ix_ventas_cliente        ON tb_ventas (id_cliente);
CREATE INDEX ix_ventas_fecha          ON tb_ventas (fecha);
CREATE INDEX ix_ventas_detalle_prod   ON tb_ventas_detalle (id_producto);
CREATE INDEX ix_ordenes_solicitud     ON tb_ordenes_prod (fecha_solicitud);
CREATE INDEX ix_ordenes_detalle_prod  ON tb_ordenes_detalle (id_producto);
CREATE INDEX ix_historial_orden       ON tb_historial (id_orden, fecha_estado);
CREATE INDEX ix_notificaciones_leida  ON tb_notificaciones (leida, fecha DESC);

-- ---------------------------------------------------------------------
-- 10. Seguridad en Supabase: RLS activado y sin políticas.
--     La API automática de Supabase (claves anon y authenticated) no puede
--     leer ni escribir nada. El backend se conecta con la URL de la base
--     como dueño de las tablas, así que no lo afecta.
-- ---------------------------------------------------------------------

ALTER TABLE tb_roles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_permisos         ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_roles_permisos   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_usuarios         ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_clientes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_empleados        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_categorias       ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_unidad_medida    ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_horario          ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_proveedor        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_insumo           ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_producto         ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_detalle_fichas   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_producto_horario ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_compras          ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_detalle_compra   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_lote             ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_ventas           ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_ventas_detalle   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_ordenes_prod     ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_ordenes_detalle  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_historial        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_pedidos_ordenes  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tb_notificaciones   ENABLE ROW LEVEL SECURITY;

COMMIT;
