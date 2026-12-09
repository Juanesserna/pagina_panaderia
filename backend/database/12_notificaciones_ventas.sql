-- =====================================================================
-- 12 · Notificaciones reales y estados de las ventas
-- Para la base que ya tiene 01 a 11 ejecutados.
--
-- 1) tb_notificaciones_leidas: cada usuario marca sus notificaciones como
--    leídas (lo que lee el Gerente sigue sin leer para el Vendedor).
--    La columna tb_notificaciones.leida deja de usarse.
--
-- 2) tb_alertas_vigentes: condiciones de inventario que ya avisaron y siguen
--    ocurriendo (stock bajo, agotado, lote por vencer, lote vencido). Mientras
--    la condición siga, no se repite el aviso; si se corrige y vuelve a pasar,
--    avisa de nuevo. La clave es, por ejemplo, 'insumo-bajo-5' o 'lote-vencido-12'.
--
-- 3) Las ventas (presenciales y de la página) solo usan pendiente, completado
--    y anulado: las que quedaron en "pago parcial" o "en proceso" vuelven a
--    "pendiente" (los pedidos no cambian).
--
-- Se puede correr más de una vez sin duplicar nada.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS tb_notificaciones_leidas (
  id_notificacion integer     NOT NULL REFERENCES tb_notificaciones (id_notificacion) ON DELETE CASCADE,
  id_usuario      integer     NOT NULL REFERENCES tb_usuarios (id_usuario) ON DELETE CASCADE,
  fecha           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_notificacion, id_usuario)
);
CREATE INDEX IF NOT EXISTS ix_notificaciones_leidas_usuario ON tb_notificaciones_leidas (id_usuario);
ALTER TABLE tb_notificaciones_leidas ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS tb_alertas_vigentes (
  clave varchar(60) PRIMARY KEY,
  fecha timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE tb_alertas_vigentes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS ix_notificaciones_fecha ON tb_notificaciones (fecha DESC);

-- Ventas: solo pendiente, completado y anulado
WITH cambiadas AS (
  UPDATE tb_ventas SET estado = 'pendiente'
  WHERE canal <> 'encargo' AND estado IN ('pago parcial', 'en proceso')
  RETURNING id_venta
)
INSERT INTO tb_historial_venta (id_venta, estado, motivo)
SELECT id_venta, 'pendiente', 'Las ventas solo usan pendiente, completado y anulado' FROM cambiadas;

COMMIT;
