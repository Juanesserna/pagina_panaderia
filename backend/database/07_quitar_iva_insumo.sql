-- =====================================================================
-- 07 · Compras: se quita el IVA por insumo
-- Solo queda tb_compras.iva_total, que lo ingresa el empleado al registrar
-- la compra (el valor de la factura). Las líneas ya no llevan IVA.
-- Para la base que ya tiene 01_esquema.sql ejecutado.
-- =====================================================================
BEGIN;

ALTER TABLE tb_detalle_compra DROP COLUMN IF EXISTS iva_insumo;

COMMENT ON COLUMN tb_compras.iva_total IS 'IVA total de la factura, en pesos. Lo ingresa el empleado que registra la compra.';

COMMIT;
