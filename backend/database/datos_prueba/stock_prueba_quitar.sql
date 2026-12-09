-- =====================================================================
-- DATOS DE PRUEBA · Quitar el stock de prueba (antes de salir a producción)
--
-- 1) La compra STOCK-PRUEBA-001 queda ANULADA y sus lotes en 0.
--    No se borra: las órdenes de producción que usaron esos lotes conservan
--    su historial.
-- 2) OPCIONAL (descomentar): dejar en 0 el stock de TODOS los productos,
--    para empezar con el inventario real.
-- Se puede correr varias veces.
-- =====================================================================
BEGIN;

UPDATE tb_lote l
SET cantidad_disponible = 0
FROM tb_detalle_compra d
JOIN tb_compras c    ON c.id_compra = d.id_compra
JOIN tb_proveedor p  ON p.id_proveedor = c.id_proveedor
WHERE l.id_detalle_compra = d.id_detalle_compra
  AND p.nit = '000000000-0' AND c.numero_factura = 'STOCK-PRUEBA-001';

UPDATE tb_compras c
SET estado = 'anulada'
FROM tb_proveedor p
WHERE p.id_proveedor = c.id_proveedor
  AND p.nit = '000000000-0' AND c.numero_factura = 'STOCK-PRUEBA-001';

UPDATE tb_proveedor SET estado = false WHERE nit = '000000000-0';

-- 2) OPCIONAL: stock de todos los productos en 0
-- UPDATE tb_producto SET stock_actual = 0;

COMMIT;
