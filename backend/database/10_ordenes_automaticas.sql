-- =====================================================================
-- 10 · Producción: órdenes automáticas por franja
-- Para la base que ya tiene 01 a 09 ejecutados.
--
-- Al iniciar cada franja (tb_horario) el backend genera UNA orden automática
-- con los productos activos que tienen producción automática en esa franja,
-- cada uno con su cantidad mínima de producción.
--
-- 1) id_horario y fecha_franja: de qué franja y de qué día (hora de Colombia)
--    es la orden. Solo las automáticas los llevan.
-- 2) ux_ordenes_franja: una sola orden por franja y día, aunque dos procesos
--    intenten generarla a la vez.
--
-- Se puede correr más de una vez sin duplicar nada.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

ALTER TABLE tb_ordenes_prod ADD COLUMN IF NOT EXISTS id_horario   integer REFERENCES tb_horario (id_horario);
ALTER TABLE tb_ordenes_prod ADD COLUMN IF NOT EXISTS fecha_franja date;

ALTER TABLE tb_ordenes_prod DROP CONSTRAINT IF EXISTS ck_ordenes_franja;
ALTER TABLE tb_ordenes_prod ADD CONSTRAINT ck_ordenes_franja CHECK (
  (id_horario IS NULL AND fecha_franja IS NULL)
  OR (automatica AND id_horario IS NOT NULL AND fecha_franja IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_ordenes_franja
  ON tb_ordenes_prod (id_horario, fecha_franja) WHERE id_horario IS NOT NULL;

COMMIT;
