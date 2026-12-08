-- =====================================================================
-- 11 · Ventas y pedidos: historial de estados
-- Para la base que ya tiene 01 a 10 ejecutados.
--
-- 1) tb_historial_venta: cada estado por el que pasa una venta o un pedido,
--    con su fecha, el motivo (obligatorio al anular un pedido) y el usuario
--    que hizo el cambio (vacío en las compras de la página).
--
-- 2) url_comprobante_1 y url_comprobante_2 guardan la RUTA del archivo dentro
--    del bucket privado de comprobantes en Supabase Storage (no un enlace
--    público). El backend entrega un enlace firmado que vence en minutos.
--
-- Se puede correr más de una vez sin duplicar nada.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS tb_historial_venta (
  id_historial integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_venta     integer      NOT NULL REFERENCES tb_ventas (id_venta) ON DELETE CASCADE,
  estado       varchar(15)  NOT NULL
                 CHECK (estado IN ('pendiente', 'pago parcial', 'en proceso', 'completado', 'anulado')),
  fecha_estado timestamptz  NOT NULL DEFAULT now(),
  motivo       varchar(300),
  id_usuario   integer      REFERENCES tb_usuarios (id_usuario) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_historial_venta ON tb_historial_venta (id_venta);
ALTER TABLE tb_historial_venta ENABLE ROW LEVEL SECURITY;

-- Las ventas que ya existan arrancan su historial con el estado actual
INSERT INTO tb_historial_venta (id_venta, estado, fecha_estado)
SELECT v.id_venta, v.estado, v.fecha
FROM tb_ventas v
WHERE NOT EXISTS (SELECT 1 FROM tb_historial_venta h WHERE h.id_venta = v.id_venta);

COMMENT ON COLUMN tb_ventas.url_comprobante_1 IS 'Ruta del archivo en el bucket privado de comprobantes (Supabase Storage)';
COMMENT ON COLUMN tb_ventas.url_comprobante_2 IS 'Ruta del archivo en el bucket privado de comprobantes (Supabase Storage)';

COMMIT;
