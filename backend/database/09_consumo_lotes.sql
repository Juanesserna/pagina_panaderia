-- =====================================================================
-- 09 · Producción: consumo de insumos por lote
-- Para la base que ya tiene 01 a 08 ejecutados.
--
-- 1) tb_consumo_lote: qué lote y cuánto gastó cada producto de una orden.
--    Los insumos se descuentan al crear la orden (de los lotes que vencen
--    primero). Al cancelar o eliminar la orden, o al editar sus cantidades,
--    se devuelve exactamente a esos mismos lotes.
--    La cantidad va en la unidad del insumo (kg, L o und).
--
-- 2) TEMPORAL (hasta el login real, fase 4.9): el empleado que genera una
--    orden manual queda opcional, porque todavía no hay empleados en la base
--    ni un usuario ligado a un empleado. En la fase 4.9 se vuelve a exigir:
--      ALTER TABLE tb_ordenes_prod ADD CONSTRAINT ck_ordenes_generador
--        CHECK (automatica OR id_empleado IS NOT NULL);
--
-- Se puede correr más de una vez sin duplicar nada.
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS tb_consumo_lote (
  id_consumo  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_orden    integer       NOT NULL,
  id_producto integer       NOT NULL,
  id_lote     integer       NOT NULL REFERENCES tb_lote (id_lote),
  cantidad    numeric(12,3) NOT NULL CHECK (cantidad > 0),
  -- Si se borra la orden o el producto de la orden, se borra su consumo
  -- (antes, el backend devuelve la cantidad al lote)
  FOREIGN KEY (id_orden, id_producto)
    REFERENCES tb_ordenes_detalle (id_orden, id_producto) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ix_consumo_orden ON tb_consumo_lote (id_orden, id_producto);
CREATE INDEX IF NOT EXISTS ix_consumo_lote  ON tb_consumo_lote (id_lote);

ALTER TABLE tb_consumo_lote ENABLE ROW LEVEL SECURITY;

ALTER TABLE tb_ordenes_prod DROP CONSTRAINT IF EXISTS ck_ordenes_generador;

COMMIT;
