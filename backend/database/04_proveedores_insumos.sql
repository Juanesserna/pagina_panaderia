-- =====================================================================
-- Al Horno · Carga de proveedores e insumos (PostgreSQL / Supabase)
-- Base: script del encargado de Empleados e Insumos, adaptado a la BD actual.
-- Ejecutar después de 03_migracion_estructura.sql. Después: 05 y 06.
--
-- Qué cambió respecto al script original:
--   · No crea tablas: tb_proveedor, tb_categorias, tb_unidad_medida y tb_insumo
--     ya existen (columnas y nombres de la BD).
--   · Proveedores: nombre → nombre_empresa, correo → email, contacto → nombre_contacto.
--     Se quitaron de los nombres las notas "(… por confirmar)": quedan aquí
--     como comentario.
--   · Sin reiniciar ids en 1001/2001: la BD numera sola.
--   · Categorías de insumo en tb_categorias con tipo 'insumo'.
--   · Las unidades de medida ya existen (02_datos_iniciales.sql).
--   · Insumos sin descripción ni stock_actual (el stock se calcula con los
--     lotes); costo_maximo queda vacío hasta que se defina.
--   · Se agregan 4 insumos que usan las recetas de productos.
--
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1) Proveedores
-- ---------------------------------------------------------------------
INSERT INTO tb_proveedor (nombre_empresa, nit, telefono, email, direccion, nombre_contacto) VALUES
('Postobón S.A.', '890.903.939-5', '604 555 0101', 'pedidos.postobon@ejemplo.com', 'Calle 48 # 52-18, Copacabana, Antioquia', 'Laura Gómez'),
('Industria Nacional de Gaseosas S.A. (Coca-Cola FEMSA)', '890.903.858-7', '604 555 0102', 'ventas.cocacola@ejemplo.com', 'Carrera 50 # 49-25, Copacabana, Antioquia', 'Carlos Ramírez'),
('Mundo Huevo Antioquia', '900.123.456-1', '604 555 0103', 'contacto.mundohuevo@ejemplo.com', 'Calle 51 # 50-30, Copacabana, Antioquia', 'Diana Restrepo'),        -- nombre comercial; razón social por confirmar
('Huevos Kikes', '901.234.567-2', '604 555 0104', 'pedidos.kikes@ejemplo.com', 'Carrera 49 # 48-16, Copacabana, Antioquia', 'Jorge Valencia'),                         -- marca; titular jurídico por confirmar
('Cooperativa Colanta Ltda.', '890.904.478-6', '604 555 0105', 'ventas.colanta@ejemplo.com', 'Carrera 52 # 50-40, Copacabana, Antioquia', 'Mónica Pérez'),
('Productos Naturales de la Sabana S.A.S. (Alquería)', '860.004.922-4', '604 555 0106', 'pedidos.alqueria@ejemplo.com', 'Calle 50 # 51-22, Copacabana, Antioquia', 'Felipe Torres'),
('Industria de Alimentos Zenú S.A.S.', '811.035.741-2', '604 555 0107', 'ventas.zenu@ejemplo.com', 'Carrera 51 # 50-18, Copacabana, Antioquia', 'Natalia Castro'),
('Bavaria & Cía. S.C.A.', '860.005.224-6', '604 555 0108', 'pedidos.bavaria@ejemplo.com', 'Calle 52 # 49-35, Copacabana, Antioquia', 'Santiago Muñoz'),
('Alpina Productos Alimenticios S.A.S. - BIC', '860.025.900-2', '604 555 0109', 'ventas.alpina@ejemplo.com', 'Carrera 50 # 52-14, Copacabana, Antioquia', 'Paola Herrera'),
('Distri Paisa', '902.345.678-3', '604 555 0110', 'contacto.distripaisa@ejemplo.com', 'Calle 49 # 53-20, Copacabana, Antioquia', 'Andrés Cárdenas'),                        -- nombre comercial; razón social por confirmar
('La Despensa Campesina', '903.456.789-4', '604 555 0111', 'pedidos.despensa@ejemplo.com', 'Carrera 51 # 51-08, Copacabana, Antioquia', 'Claudia Vélez'),                -- nombre comercial; razón social por confirmar
('Distribuidora RS La 52 S.A.S. (Distribuidora La 52)', '904.567.890-5', '604 555 0112', 'ventas.la52@ejemplo.com', 'Calle 51 # 55-44, Copacabana, Antioquia', 'Mauricio Gil');

-- ---------------------------------------------------------------------
-- 2) Categorías de insumo
-- ---------------------------------------------------------------------
INSERT INTO tb_categorias (nombre, tipo)
SELECT v.nombre, 'insumo'
FROM (VALUES
  ('Harinas, almidones y derivados'), ('Azúcares y dulces'), ('Grasas y aceites'),
  ('Huevos y lácteos'), ('Chocolate y cacao'), ('Leudantes y aditivos'),
  ('Esencias, extractos y colorantes'), ('Especias y condimentos'),
  ('Frutas, frutos secos y verduras'), ('Carnes y embutidos'), ('Empaque')
) AS v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM tb_categorias c WHERE lower(c.nombre) = lower(v.nombre));

-- ---------------------------------------------------------------------
-- 3) Insumos: nombre, categoría y unidad
--    Unidades: kg por defecto; L para líquidos; ml para esencias,
--    extractos, colorantes y glicerina; und para lo que se cuenta.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_insumo (
    nombre    text PRIMARY KEY,
    categoria text NOT NULL,
    unidad    text NOT NULL DEFAULT 'kg'
) ON COMMIT DROP;

INSERT INTO tmp_insumo (nombre, categoria)
SELECT v.nombre, v.categoria
FROM (
  SELECT unnest(ARRAY['Harina de trigo (común y para pastelería)','Harina integral','Harina de centeno',
    'Harina de maíz','Harina de coco','Fécula (de maíz)','Almidón de yuca','Almidón agrio','Colmaíz',
    'Promasa amarilla','Salvado de trigo','Avena en hojuelas','Miga de pan','Galletas sultán']), 'Harinas, almidones y derivados'
  UNION ALL
  SELECT unnest(ARRAY['Azúcar refinada','Azúcar xxx','Azúcar blanca','Azúcar corriente',
    'Azúcar pulverizada o glas','Panela raspada','Miel de panela','Miel','Mermelada (guayaba, fresa)',
    'Bocadillo','Arequipe']), 'Azúcares y dulces'
  UNION ALL
  SELECT unnest(ARRAY['Margarina','Margarina dura','Margarina vitrina o vitina (para empastar)',
    'Mantequilla (con y sin sal)','Manteca vegetal','Manteca o grasa de cerdo','Aceite de girasol',
    'Aceite de oliva','Aceite vegetal (cocina y freír)']), 'Grasas y aceites'
  UNION ALL
  SELECT unnest(ARRAY['Huevos (enteros, claras, yemas)','Leche líquida o entera','Leche en polvo',
    'Leche condensada','Crema de leche','Queso crema','Queso para untar','Mascarpone','Queso costeño',
    'Queso campesino','Queso parmesano','Queso blanco','Yogur sin sabor','Whip topping']), 'Huevos y lácteos'
  UNION ALL
  SELECT unnest(ARRAY['Cocoa o cacao en polvo','Cobertura de chocolate','Cubierta de chocolate',
    'Chocolate negro','Chocolate blanco','Chocolate fundido','Chips de chocolate',
    'Galletas y corazones de chocolate','Galletas Oreo','Galletas Oreo mini']), 'Chocolate y cacao'
  UNION ALL
  SELECT unnest(ARRAY['Levadura (fresca y seca)','Polvo de hornear','Bicarbonato de sodio',
    'Cremor tártaro','Gelatina sin sabor','Glicerina','Vinagre (blanco y común)','Sal','Sal gruesa',
    'Agua']), 'Leudantes y aditivos'
  UNION ALL
  SELECT unnest(ARRAY['Esencia de vainilla','Esencia de banano','Esencia de mantequilla',
    'Esencia de queso','Esencia de coco','Esencia de canela','Esencia de hinojo / extracto de hinojo',
    'Extracto de piña','Extracto de naranja','Color caramelo','Colorante rojo','Rojo escarlata',
    'Colorante (macarrones)','Brandy','Licor o café (opcional)']), 'Esencias, extractos y colorantes'
  UNION ALL
  SELECT unnest(ARRAY['Canela en polvo','Canela en astilla','Clavos de olor molidos','Cardamomo',
    'Nuez moscada','Comino (molido y en grano)','Orégano','Tomillo','Romero','Paprika',
    'Pimienta (negra y molida)','Finas hierbas','Ajonjolí']), 'Especias y condimentos'
  UNION ALL
  SELECT unnest(ARRAY['Pulpa de frutas','Puré de fresa y fresas','Bananos','Manzana','Zanahoria',
    'Calabaza','Naranja (jugo, corteza, ralladura)','Limón (jugo, ralladura)','Uvas pasas',
    'Ciruelas pasas','Brevas','Coco rallado','Coco deshidratado','Almendra en polvo',
    'Nueces y nueces crocantes','Cebolla blanca','Pimentón','Ají picante','Ajos','Aceitunas',
    'Alcaparras']), 'Frutas, frutos secos y verduras'
  UNION ALL
  SELECT unnest(ARRAY['Carne de res molida','Jamón','Tocineta','Chicharrón']), 'Carnes y embutidos'
  UNION ALL
  SELECT unnest(ARRAY['Frascos (para mermelada)']), 'Empaque'
) AS v(nombre, categoria);

-- Ajuste de unidades (supuesto del compañero, revisado)
UPDATE tmp_insumo SET unidad = 'L'
WHERE nombre IN ('Leche líquida o entera', 'Crema de leche', 'Yogur sin sabor', 'Aceite de girasol',
                 'Aceite de oliva', 'Aceite vegetal (cocina y freír)', 'Vinagre (blanco y común)', 'Agua');

-- Solo kg, L y und (validado 2026-12-08): esencias y glicerina también en L
UPDATE tmp_insumo SET unidad = 'L'
WHERE categoria = 'Esencias, extractos y colorantes' OR nombre = 'Glicerina';

UPDATE tmp_insumo SET unidad = 'und'
WHERE nombre IN ('Huevos (enteros, claras, yemas)', 'Bananos', 'Manzana', 'Frascos (para mermelada)',
                 'Galletas y corazones de chocolate', 'Galletas Oreo', 'Galletas Oreo mini',
                 'Galletas sultán');   -- sultán: paquete

-- Validaciones
DO $$
DECLARE faltan text;
BEGIN
    SELECT string_agg(t.nombre, ', ') INTO faltan
    FROM tmp_insumo t WHERE EXISTS (SELECT 1 FROM tb_insumo i WHERE lower(i.nombre) = lower(t.nombre));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Estos insumos ya existen en tb_insumo: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT t.unidad, ', ') INTO faltan
    FROM tmp_insumo t WHERE NOT EXISTS (SELECT 1 FROM tb_unidad_medida u WHERE u.abreviatura = t.unidad);
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Unidades que no existen en tb_unidad_medida: %', faltan;
    END IF;
END $$;

INSERT INTO tb_insumo (nombre, id_categoria, id_unidad_medida)
SELECT t.nombre, c.id_categoria, u.id_unidad_medida
FROM tmp_insumo t
JOIN tb_categorias    c ON lower(c.nombre) = lower(t.categoria) AND c.tipo IN ('insumo', 'ambos')
JOIN tb_unidad_medida u ON u.abreviatura = t.unidad;

COMMIT;
