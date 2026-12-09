-- =====================================================================
-- DATOS DE PRUEBA · Stock de insumos para poder crear órdenes de producción
-- TEMPORAL: antes de salir a producción se quita con stock_prueba_quitar.sql
--
-- Crea UNA compra de prueba (factura STOCK-PRUEBA-001, de un proveedor de
-- prueba) con un lote por cada insumo activo:
--   · kg y L: 100 · und: 1000 · vence el 2027-12-31 · valor $0 (no altera costos)
-- Se puede correr varias veces: si la compra ya existe, no hace nada.
-- No está numerado a propósito: npm run db:reset no lo ejecuta.
-- =====================================================================
BEGIN;

-- Proveedor de prueba (NIT inventado, fácil de reconocer)
INSERT INTO tb_proveedor (nombre_empresa, nit, nombre_contacto, estado)
SELECT 'Proveedor de prueba (stock inicial)', '000000000-0', 'Datos de prueba', true
WHERE NOT EXISTS (SELECT 1 FROM tb_proveedor WHERE nit = '000000000-0');

DO $$
DECLARE
  v_proveedor integer := (SELECT id_proveedor FROM tb_proveedor WHERE nit = '000000000-0');
  v_compra    integer;
BEGIN
  IF EXISTS (SELECT 1 FROM tb_compras WHERE id_proveedor = v_proveedor AND numero_factura = 'STOCK-PRUEBA-001') THEN
    RAISE NOTICE 'La compra de prueba ya existe: no se cargó nada.';
    RETURN;
  END IF;

  INSERT INTO tb_compras (numero_factura, fecha_factura, id_proveedor, notas)
  VALUES ('STOCK-PRUEBA-001', current_date, v_proveedor,
          'DATOS DE PRUEBA: stock inicial para probar producción. Se quita con stock_prueba_quitar.sql')
  RETURNING id_compra INTO v_compra;

  -- Una línea por insumo activo, en la unidad del insumo
  WITH lineas AS (
    INSERT INTO tb_detalle_compra (id_compra, id_insumo, id_unidad_medida, cantidad_comprada, valor_unitario)
    SELECT v_compra, i.id_insumo, i.id_unidad_medida,
           CASE WHEN u.abreviatura = 'und' THEN 1000 ELSE 100 END, 0
    FROM tb_insumo i
    JOIN tb_unidad_medida u ON u.id_unidad_medida = i.id_unidad_medida
    WHERE i.estado
    RETURNING id_detalle_compra, cantidad_comprada
  )
  INSERT INTO tb_lote (id_detalle_compra, cantidad_disponible, fecha_vencimiento)
  SELECT id_detalle_compra, cantidad_comprada, DATE '2027-12-31' FROM lineas;

  RAISE NOTICE 'Compra de prueba % creada con % lotes.', v_compra,
    (SELECT count(*) FROM tb_detalle_compra WHERE id_compra = v_compra);
END $$;

COMMIT;
