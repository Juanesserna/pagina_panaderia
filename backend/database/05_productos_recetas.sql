-- =====================================================================
-- Al Horno · Carga de productos y recetas (PostgreSQL / Supabase)
-- Base: script del encargado de Productos, adaptado a la BD actual.
--
-- Requisitos (en este orden):
--   01_esquema.sql y 02_datos_iniciales.sql
--   03_migracion_estructura.sql (entre otros, estado de productos en boolean)
--   04_proveedores_insumos.sql  (los nombres de insumo que usan las recetas)
-- Después de este: 06_triggers_productos.sql.
--
-- Qué cambió respecto al script original:
--   · Sin código PT/PI: el producto se identifica por su id numérico.
--   · estado boolean (true = activo); tipo en minúscula; columnas con guion bajo.
--   · Intermedios con precio 0 (precio es obligatorio en la BD).
--   · Campos nuevos por producto: unidad, tiempo de producción, producción
--     automática y franjas (tb_producto_horario).
--   · RECETAS POR UNIDAD: el encargado las escribió por tanda y la panadería
--     no tiene el dato de cuántas unidades salen. Cada producto tiene un
--     "rendimiento" ESTIMADO (unidades por tanda) y al cargar cada cantidad se
--     divide entre él. El rendimiento NO se guarda en la BD.
--     Validación (2026-12-08): el rendimiento se fijó para que el peso de masa
--     por unidad sea el de una unidad promedio (croissant ≈ 60 g, pan de bono
--     ≈ 47 g, baguette ≈ 280 g, torta ≈ 1 kg...).
--   · Unidades: el producto y el insumo se manejan en kg, L o und; la ficha
--     (por unidad) se guarda en g, ml o und. Las líneas escritas en kg o L
--     pasan a g o ml (× 1000).
--   · Los nombres de las recetas se homologan con los de tb_insumo
--     (tabla tmp_equivalencia) y se corrigieron unidades que no cuadraban.
--
-- Estimaciones de Claude (la panadería no tiene estos datos):
--   rendimiento y tiempo de producción. Tiempo = minutos por unidad, sacado
--   del tiempo total de una tanda (amasado, reposo/fermentación, horneado)
--   dividido entre su rendimiento. Productos automáticos, franjas y cantidad
--   mínima (= tamaño de la orden automática) también son propuesta.
--   Se cambian en tmp_producto y se vuelve a correr sobre una base sin estos
--   productos.
--
-- Todo corre en una sola transacción: si algo falla, no se guarda nada.
-- =====================================================================
BEGIN;

-- ---------------------------------------------------------------------
-- 1) Categorías de producto
-- ---------------------------------------------------------------------
INSERT INTO tb_categorias (nombre, tipo)
SELECT v.nombre, 'producto'
FROM (VALUES ('Repostería y pastelería'), ('Panadería'), ('Snacks')) AS v(nombre)
WHERE NOT EXISTS (SELECT 1 FROM tb_categorias c WHERE lower(c.nombre) = lower(v.nombre));

-- (2) Los insumos que usan las recetas, incluidos Galletas Oreo, Oreo mini,
--     Galletas sultán y Whip topping, se cargan en 04_proveedores_insumos.sql.

-- ---------------------------------------------------------------------
-- 3) Productos
--    unidad:      und, kg o L (intermedios en kg o L)
--    rendimiento: unidades que salen de la receta escrita (una tanda)
--    tiempo:      minutos por unidad (fecha prevista = tiempo × cantidad)
--    automatica:  genera orden sola al inicio de cada franja
--    franjas:     'Mañana|Media mañana|Tarde|Atardecer|Noche'
--    min_prod:    cantidad mínima de producción (la de la orden automática)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_producto (
    nombre      text PRIMARY KEY,
    categoria   text    NOT NULL,
    tipo        text    NOT NULL CHECK (tipo IN ('terminado', 'intermedio')),
    unidad      text    NOT NULL,
    rendimiento numeric NOT NULL CHECK (rendimiento > 0),
    tiempo      integer NOT NULL CHECK (tiempo > 0),
    automatica  boolean NOT NULL DEFAULT false,
    franjas     text,
    min_prod    integer NOT NULL DEFAULT 1
) ON COMMIT DROP;

INSERT INTO tmp_producto (nombre, categoria, tipo, unidad, rendimiento, tiempo, automatica, franjas, min_prod) VALUES
-- ===== INTERMEDIOS (no vendibles; rendimiento en kg o L por tanda) =====
('Ganache de chocolate',               'Repostería y pastelería','intermedio','kg',0.45, 33,false,NULL,1),
('Glaseado de chocolate',              'Repostería y pastelería','intermedio','kg',0.55, 36,false,NULL,1),
('Cubierta de queso crema red velvet', 'Repostería y pastelería','intermedio','kg',0.85, 18,false,NULL,1),
('Buttercream de chocolate',           'Repostería y pastelería','intermedio','kg',0.62, 24,false,NULL,1),
('Crema de queso Oreo',                'Repostería y pastelería','intermedio','kg',0.63, 24,false,NULL,1),
('Crema de queso de zanahoria',        'Repostería y pastelería','intermedio','kg',0.50, 20,false,NULL,1),
('Mezcla genovesa',                    'Repostería y pastelería','intermedio','L', 0.75, 13,false,NULL,1),
('Masa quebrada',                      'Repostería y pastelería','intermedio','kg',1.00, 30,false,NULL,1),
('Masa quebrada de pastelería',        'Repostería y pastelería','intermedio','kg',0.14,143,false,NULL,1),
('Masa brisée',                        'Repostería y pastelería','intermedio','kg',0.70, 43,false,NULL,1),
('Masa sablée',                        'Repostería y pastelería','intermedio','kg',1.10, 27,false,NULL,1),
('Masa sucrée',                        'Repostería y pastelería','intermedio','kg',0.56, 45,false,NULL,1),
('Masa philo',                         'Repostería y pastelería','intermedio','kg',1.00, 60,false,NULL,1),
('Pasta choux',                        'Repostería y pastelería','intermedio','kg',1.00, 40,false,NULL,1),
('Hojaldre',                           'Repostería y pastelería','intermedio','kg',1.20,100,false,NULL,1),
('Crema inglesa',                      'Repostería y pastelería','intermedio','L', 0.90, 28,false,NULL,1),
('Merengue francés',                   'Repostería y pastelería','intermedio','kg',0.175,86,false,NULL,1),
('Merengue italiano',                  'Repostería y pastelería','intermedio','kg',0.40, 50,false,NULL,1),
('Merengue suizo',                     'Repostería y pastelería','intermedio','kg',0.20, 75,false,NULL,1),
('Cubierta de pastillaje',             'Repostería y pastelería','intermedio','kg',0.65, 46,false,NULL,1),
-- ===== TERMINADOS: Repostería y pastelería =====
('Torta de banano',            'Repostería y pastelería','terminado','und', 2, 45,false,NULL,1),
('María Luisa',                'Repostería y pastelería','terminado','und', 4, 23,false,NULL,1),
('Ponqué especial',            'Repostería y pastelería','terminado','und', 2, 60,false,NULL,1),
('Red velvet',                 'Repostería y pastelería','terminado','und', 1,120,false,NULL,1),
('Torta Sacher',               'Repostería y pastelería','terminado','und', 1,120,false,NULL,1),
('Brownie',                    'Repostería y pastelería','terminado','und',24,  3,false,NULL,1),
('Plancha para bizcochuelo',   'Repostería y pastelería','terminado','und', 1, 40,false,NULL,1),
('Bizcochuelo',                'Repostería y pastelería','terminado','und', 1, 60,false,NULL,1),
('Pera y liberale',            'Repostería y pastelería','terminado','und',14,  4,false,NULL,1),
('Mantecada',                  'Repostería y pastelería','terminado','und',24,  3,false,NULL,1),
('Muffins',                    'Repostería y pastelería','terminado','und',24,  3,false,NULL,1),
('Muffins de calabaza',        'Repostería y pastelería','terminado','und',24,  3,false,NULL,1),
('Cupcakes de chocolate',      'Repostería y pastelería','terminado','und',12,  5,false,NULL,1),
('Cupcakes Oreo',              'Repostería y pastelería','terminado','und',16,  4,false,NULL,1),
('Cupcakes de zanahoria',      'Repostería y pastelería','terminado','und',12,  5,false,NULL,1),
('Cheesecake de fresa',        'Repostería y pastelería','terminado','und', 1, 60,false,NULL,1),
('Cheesecake de chocolate',    'Repostería y pastelería','terminado','und', 1, 60,false,NULL,1),
('Merengues',                  'Repostería y pastelería','terminado','und',40,  3,false,NULL,1),
('Macarrones clásicos',        'Repostería y pastelería','terminado','und',50,  2,false,NULL,1),
('Helado artesanal',           'Repostería y pastelería','terminado','L',  1.5,40,false,NULL,1),
('Galletas panderos',          'Repostería y pastelería','terminado','und',60,  1,false,NULL,1),
('Cocadas',                    'Repostería y pastelería','terminado','und',20,  2,false,NULL,1),
('Alfajores',                  'Repostería y pastelería','terminado','und',30,  2,false,NULL,1),
('Galleta de chocolate',       'Repostería y pastelería','terminado','und',40,  2,false,NULL,1),
('Polvorosas',                 'Repostería y pastelería','terminado','und',40,  2,false,NULL,1),
('Galleta refrigerada',        'Repostería y pastelería','terminado','und',40,  2,false,NULL,1),
('Donas',                      'Repostería y pastelería','terminado','und',18,  5,false,NULL,1),
('Churros',                    'Repostería y pastelería','terminado','und',30,  2,false,NULL,1),
('Panetone',                   'Repostería y pastelería','terminado','und', 1,240,false,NULL,1),
-- ===== TERMINADOS: Panadería =====
('Croissant',                  'Panadería','terminado','und',16, 11,true, 'Mañana',             20),
('Pasta danesa',               'Panadería','terminado','und',15, 12,false,NULL,1),
('Mogolla dulce',              'Panadería','terminado','und',14,  9,false,NULL,1),
('Mogollitas de canela',       'Panadería','terminado','und',20,  6,false,NULL,1),
('Cucas',                      'Panadería','terminado','und',20,  3,false,NULL,1),
('Caracoles',                  'Panadería','terminado','und',40,  4,false,NULL,1),
('Pan dulce - roscones',       'Panadería','terminado','und',25,  6,true, 'Mañana',             20),
('Pan con queso',              'Panadería','terminado','und',15,  8,true, 'Mañana|Atardecer'  , 30),
('Pan granada',                'Panadería','terminado','und',12, 10,false,NULL,1),
('Pan huevito o yema',         'Panadería','terminado','und',15,  8,false,NULL,1),
('Pan de mija o mariquiteño',  'Panadería','terminado','und',16,  8,false,NULL,1),
('Pan chicharrona',            'Panadería','terminado','und',20,  6,false,NULL,1),
('Pan hamburgo',               'Panadería','terminado','und',10, 12,false,NULL,1),
('Pan venezolano',             'Panadería','terminado','und', 2, 75,false,NULL,1),
('Pan de banano',              'Panadería','terminado','und', 3, 30,false,NULL,1),
('Pan de centeno',             'Panadería','terminado','und', 2, 75,false,NULL,1),
('Pan de avena',               'Panadería','terminado','und', 2, 75,false,NULL,1),
('Pan integral con miel',      'Panadería','terminado','und', 2, 75,false,NULL,1),
('Pan integral con salvado',   'Panadería','terminado','und', 2, 75,false,NULL,1),
('Pan campesino',              'Panadería','terminado','und',12, 10,true, 'Mañana|Atardecer'  , 30),
('Pan cáscara o leche',        'Panadería','terminado','und',15,  8,true, 'Mañana|Atardecer'  , 30),
('Pan coco',                   'Panadería','terminado','und',12, 10,true, 'Mañana',             30),
('Masa para tostadas',         'Panadería','terminado','und', 2, 90,false,NULL,1),
('Pan molde',                  'Panadería','terminado','und', 1,150,false,NULL,1),
('Pan de maíz',                'Panadería','terminado','und',12, 10,false,NULL,1),
('Pan de hierbas y ajo',       'Panadería','terminado','und',12, 10,false,NULL,1),
('Masa pan perro / hamburguesa','Panadería','terminado','und',12, 10,false,NULL,1),
('Pan de Aranda',              'Panadería','terminado','und', 2, 90,false,NULL,1),
('Pan ciabatta',               'Panadería','terminado','und', 6, 30,false,NULL,1),
('Pan francés baguette',       'Panadería','terminado','und', 3, 60,true, 'Mañana|Atardecer'  , 15),
('Focaccia',                   'Panadería','terminado','und', 1,150,false,NULL,1),
-- ===== TERMINADOS: Snacks =====
('Quiche Lorraine',            'Snacks','terminado','und', 1, 60,false,NULL,1),
('Galletas saladas',           'Snacks','terminado','und',40,  2,false,NULL,1),
('Galletas parmesanas',        'Snacks','terminado','und',50,  1,false,NULL,1),
('Saladitas de comino',        'Snacks','terminado','und',50,  1,false,NULL,1),
('Empanadas de Cambray',       'Snacks','terminado','und',25,  4,false,NULL,1),
('Buñuelos',                   'Snacks','terminado','und',25,  3,true, 'Mañana',             30),
('Caliéntanos',                'Snacks','terminado','und',20,  6,false,NULL,1),
('Pan de bono',                'Snacks','terminado','und',25,  3,true, 'Mañana|Atardecer'  , 30),
('Pan de yuca bogotano',       'Snacks','terminado','und',25,  3,true, 'Mañana',             30),
('Palitroques',                'Snacks','terminado','und',40,  2,false,NULL,1),
('Torcidos de sal',            'Snacks','terminado','und',20,  6,false,NULL,1),
('Palos de queso',             'Snacks','terminado','und',15,  6,false,NULL,1),
('Empanadas tucumanas',        'Snacks','terminado','und',20,  6,false,NULL,1),
('Empanadas chilenas',         'Snacks','terminado','und',15,  8,false,NULL,1);

-- ---------------------------------------------------------------------
-- 4) Homologación: nombre usado en la receta → nombre en tb_insumo
--    (los que ya coinciden no se listan)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_equivalencia (
    receta text PRIMARY KEY,
    insumo text NOT NULL
) ON COMMIT DROP;

INSERT INTO tmp_equivalencia (receta, insumo) VALUES
('Harina de trigo',                 'Harina de trigo (común y para pastelería)'),
('Harina de trigo para pastelería', 'Harina de trigo (común y para pastelería)'),
('Fécula',                          'Fécula (de maíz)'),
('Azúcar',                          'Azúcar blanca'),
('Azúcar pulverizada',              'Azúcar pulverizada o glas'),
('Mermelada',                       'Mermelada (guayaba, fresa)'),
('Mantequilla',                     'Mantequilla (con y sin sal)'),
('Margarina para empastar',         'Margarina vitrina o vitina (para empastar)'),
('Manteca de cerdo',                'Manteca o grasa de cerdo'),
('Aceite vegetal',                  'Aceite vegetal (cocina y freír)'),
('Huevos',                          'Huevos (enteros, claras, yemas)'),
('Claras de huevo',                 'Huevos (enteros, claras, yemas)'),   -- 1 clara = 1 huevo
('Yemas de huevo',                  'Huevos (enteros, claras, yemas)'),   -- 1 yema = 1 huevo
('Leche',                           'Leche líquida o entera'),
('Cocoa',                           'Cocoa o cacao en polvo'),
('Levadura',                        'Levadura (fresca y seca)'),
('Levadura fresca',                 'Levadura (fresca y seca)'),
('Vinagre',                         'Vinagre (blanco y común)'),
('Clavos de olor',                  'Clavos de olor molidos'),
('Comino',                          'Comino (molido y en grano)'),
('Banano',                          'Bananos'),
('Naranja',                         'Naranja (jugo, corteza, ralladura)'),
('Jugo de naranja',                 'Naranja (jugo, corteza, ralladura)'),
('Corteza de naranja',              'Naranja (jugo, corteza, ralladura)'),
('Limón',                           'Limón (jugo, ralladura)'),
('Puré de fresa',                   'Puré de fresa y fresas'),
('Nueces',                          'Nueces y nueces crocantes');

-- ---------------------------------------------------------------------
-- 5) Recetas POR TANDA, tal como las escribió el encargado:
--    'Componente:cantidad:unidad|...'. Si el componente es un intermedio
--    con unidad 'und', significa "una tanda" de ese intermedio.
--    Líneas corregidas para que la unidad cuadre con la del insumo:
--      Cubierta de pastillaje  Glicerina 45 g          → 36 ml (insumo en L)
--      Helado artesanal        Sal 1 kg                → se quita (validado)
--      Donas                   Aceite vegetal 1000 ml  → 150 ml (lo que absorbe la fritura)
--      Torta de banano         Banano 500 g            → 4 und
--      María Luisa             Naranja 2 und           → 400 g
--                              Jugo de naranja 500 ml  → 1200 g de naranja (≈ 6 naranjas)
--      Ponqué especial         Corteza de naranja 10 g → 200 g (1 naranja)
--      Cupcakes de zanahoria   Manzana 130 g           → 1 und
--      Merengues               Limón 2 und             → 150 g
--      Macarrones clásicos     Claras de huevo 210 g   → 7 und
--      Empanadas chilenas      Ajos 3 und              → 15 g (3 dientes)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_receta (
    producto   text,
    componente text,
    cantidad   numeric,
    unidad     text
) ON COMMIT DROP;

INSERT INTO tmp_receta (producto, componente, cantidad, unidad)
SELECT r.producto,
       trim(split_part(c, ':', 1)),
       split_part(c, ':', 2)::numeric,
       trim(split_part(c, ':', 3))
FROM (VALUES
-- ===== INTERMEDIOS =====
('Ganache de chocolate','Cobertura de chocolate:300:g|Crema de leche:150:ml'),
('Glaseado de chocolate','Azúcar:150:g|Agua:150:ml|Cobertura de chocolate:300:g'),
('Cubierta de queso crema red velvet','Queso crema:400:g|Mantequilla:300:g|Azúcar pulverizada:150:g'),
('Buttercream de chocolate','Mantequilla:250:g|Azúcar pulverizada:250:g|Chocolate negro:120:g'),
('Crema de queso Oreo','Mascarpone:200:g|Azúcar pulverizada:200:g|Mantequilla:100:g|Galletas Oreo:12:und'),
('Crema de queso de zanahoria','Queso crema:140:g|Azúcar pulverizada:300:g|Mantequilla:50:g|Leche:15:ml'),
('Mezcla genovesa','Crema de leche:250:ml|Leche condensada:250:g|Leche:250:ml'),
('Masa quebrada','Harina de trigo:500:g|Azúcar:20:g|Sal:15:g|Mantequilla:350:g|Huevos:2:und|Agua:45:ml'),
('Masa quebrada de pastelería','Harina de trigo para pastelería:75:g|Mantequilla:35:g|Sal:1:g|Agua:30:ml'),
('Masa brisée','Harina de trigo:375:g|Mantequilla:175:g|Sal:5:g|Azúcar:30:g|Huevos:1:und|Yemas de huevo:2:und|Agua:30:ml'),
('Masa sablée','Harina de trigo:500:g|Mantequilla:300:g|Sal:5:g|Azúcar:200:g|Huevos:2:und'),
('Masa sucrée','Harina de trigo:250:g|Mantequilla:115:g|Sal:5:g|Azúcar:140:g|Huevos:1:und'),
('Masa philo','Harina de trigo:500:g|Vinagre:50:ml|Sal:10:g|Fécula:500:g'),
('Pasta choux','Harina de trigo:500:g|Manteca vegetal:250:g|Azúcar:10:g|Sal:10:g|Huevos:6:und'),
('Hojaldre','Harina de trigo:500:g|Sal:10:g|Azúcar:50:g|Margarina:50:g|Agua:250:ml|Margarina para empastar:375:g'),
('Crema inglesa','Leche:600:ml|Azúcar:150:g|Fécula:50:g|Yemas de huevo:6:und'),
('Merengue francés','Azúcar:115:g|Claras de huevo:2:und'),
('Merengue italiano','Azúcar:250:g|Agua:60:ml|Claras de huevo:5:und'),
('Merengue suizo','Azúcar:125:g|Agua:50:ml|Claras de huevo:2:und'),
('Cubierta de pastillaje','Azúcar pulverizada:500:g|Agua:100:ml|Glicerina:36:ml|Gelatina sin sabor:10:g'),
-- ===== REPOSTERÍA Y PASTELERÍA =====
('Torta de banano','Harina de trigo:500:g|Leche en polvo:30:g|Polvo de hornear:15:g|Azúcar:250:g|Margarina:250:g|Huevos:2:und|Banano:4:und|Leche:125:ml|Panela raspada:250:g|Esencia de banano:5:ml|Sal:2:g'),
('María Luisa','Margarina:500:g|Azúcar:600:g|Naranja:400:g|Harina de trigo:700:g|Polvo de hornear:20:g|Jugo de naranja:1200:g|Huevos:10:und'),
('Ponqué especial','Mantequilla:500:g|Azúcar:500:g|Nuez moscada:5:g|Esencia de vainilla:5:ml|Corteza de naranja:200:g|Color caramelo:60:ml|Huevos:10:und|Uvas pasas:125:g|Ciruelas pasas:125:g|Brevas:125:g|Polvo de hornear:10:g|Harina de trigo:500:g'),
('Red velvet','Huevos:8:und|Harina de trigo:400:g|Azúcar pulverizada:350:g|Mantequilla:350:g|Crema de leche:250:ml|Vinagre:15:ml|Cocoa:18:g|Colorante rojo:15:ml|Polvo de hornear:5:g|Cubierta de queso crema red velvet:1:und'),
('Torta Sacher','Huevos:6:und|Azúcar:180:g|Harina de trigo:150:g|Cocoa:60:g|Agua:75:ml|Ganache de chocolate:1:und|Glaseado de chocolate:1:und'),
('Brownie','Margarina:250:g|Leche:450:ml|Cocoa:250:g|Azúcar:375:g|Huevos:6:und|Harina de trigo:375:g|Sal:5:g|Polvo de hornear:5:g|Esencia de vainilla:5:ml'),
('Plancha para bizcochuelo','Huevos:12:und|Azúcar:360:g|Harina de trigo:360:g|Agua:75:ml'),
('Bizcochuelo','Huevos:6:und|Azúcar:180:g|Harina de trigo:180:g|Agua:75:ml|Polvo de hornear:5:g|Mezcla genovesa:1:und'),
('Pera y liberale','Harina de trigo:500:g|Polvo de hornear:10:g|Azúcar:250:g|Margarina:80:g|Huevos:2:und|Esencia de vainilla:5:ml|Levadura:15:g'),
('Mantecada','Harina de trigo:500:g|Fécula:80:g|Polvo de hornear:10:g|Azúcar:400:g|Margarina:400:g|Huevos:6:und|Leche:350:ml'),
('Muffins','Harina de trigo:500:g|Margarina:500:g|Azúcar:500:g|Huevos:6:und|Polvo de hornear:7:g|Queso crema:125:g|Leche:125:ml'),
('Muffins de calabaza','Calabaza:600:g|Azúcar:450:g|Huevos:3:und|Harina de trigo:450:g|Levadura:10:g|Polvo de hornear:5:g|Margarina:250:g'),
('Cupcakes de chocolate','Azúcar:200:g|Mantequilla:100:g|Harina de trigo:180:g|Huevos:3:und|Cocoa:50:g|Polvo de hornear:10:g|Leche:100:ml|Buttercream de chocolate:1:und'),
('Cupcakes Oreo','Mantequilla:100:g|Azúcar:200:g|Huevos:2:und|Harina de trigo:200:g|Galletas Oreo:24:und|Esencia de vainilla:5:ml|Polvo de hornear:10:g|Yogur sin sabor:120:ml|Nueces:30:g|Galletas Oreo mini:12:und|Crema de queso Oreo:1:und'),
('Cupcakes de zanahoria','Azúcar:120:g|Aceite de girasol:120:ml|Huevos:2:und|Harina de trigo:130:g|Canela en polvo:2:g|Clavos de olor:1:g|Cardamomo:0.5:g|Bicarbonato de sodio:5:g|Zanahoria:150:g|Manzana:1:und|Crema de queso de zanahoria:1:und'),
('Cheesecake de fresa','Galletas sultán:1:und|Mantequilla:160:g|Gelatina sin sabor:30:g|Crema de leche:250:ml|Puré de fresa:500:g|Azúcar:250:g|Queso crema:500:g'),
('Cheesecake de chocolate','Galletas sultán:1:und|Mantequilla:160:g|Gelatina sin sabor:30:g|Crema de leche:250:ml|Cobertura de chocolate:500:g|Azúcar:250:g|Queso crema:500:g'),
('Merengues','Claras de huevo:7:und|Azúcar:500:g|Limón:150:g'),
('Macarrones clásicos','Almendra en polvo:300:g|Azúcar pulverizada:300:g|Claras de huevo:7:und|Azúcar:330:g|Agua:100:ml|Cremor tártaro:1:g'),
('Helado artesanal','Pulpa de frutas:500:g|Azúcar:100:g|Crema de leche:200:ml|Leche condensada:200:g|Whip topping:200:g|Leche:125:ml'),
('Galletas panderos','Azúcar pulverizada:200:g|Margarina:200:g|Huevos:2:und|Fécula:500:g|Harina de trigo:200:g'),
('Cocadas','Coco rallado:500:g|Azúcar:375:g|Claras de huevo:6:und|Harina de trigo:125:g'),
('Alfajores','Harina de trigo:375:g|Fécula:250:g|Margarina:375:g|Azúcar pulverizada:165:g|Esencia de coco:5:ml'),
('Galleta de chocolate','Margarina:250:g|Azúcar pulverizada:300:g|Cocoa:30:g|Yemas de huevo:3:und|Harina de trigo:500:g|Chips de chocolate:125:g'),
('Polvorosas','Margarina:250:g|Azúcar:400:g|Huevos:2:und|Esencia de banano:5:ml|Harina de trigo:250:g|Fécula:250:g|Bocadillo:100:g|Polvo de hornear:5:g'),
('Galleta refrigerada','Harina de trigo:500:g|Margarina dura:340:g|Azúcar pulverizada:200:g'),
('Donas','Harina de trigo:500:g|Azúcar:90:g|Sal:5:g|Margarina:120:g|Huevos:2:und|Levadura:20:g|Azúcar pulverizada:100:g|Mermelada:250:g|Aceite vegetal:150:ml'),
('Churros','Agua:750:ml|Azúcar:80:g|Margarina:250:g|Harina de trigo:500:g|Sal:10:g|Huevos:5:und'),
('Panetone','Harina de trigo:500:g|Levadura:30:g|Azúcar:100:g|Margarina:80:g|Huevos:1:und'),
-- ===== PANADERÍA =====
('Croissant','Harina de trigo:500:g|Levadura:20:g|Sal:10:g|Azúcar:50:g|Margarina:70:g|Huevos:1:und|Esencia de mantequilla:5:ml|Leche en polvo:10:g|Margarina para empastar:250:g'),
('Pasta danesa','Harina de trigo:500:g|Agua:50:ml|Azúcar:100:g|Margarina:65:g|Margarina para empastar:250:g|Sal:2.5:g|Levadura:20:g|Huevos:1:und'),
('Mogolla dulce','Harina de trigo:500:g|Levadura:25:g|Azúcar:100:g|Margarina:60:g|Sal:5:g|Huevos:1:und|Bocadillo:250:g'),
('Mogollitas de canela','Harina de trigo:500:g|Agua:250:ml|Levadura:20:g|Azúcar:100:g|Margarina:60:g|Sal:5:g|Esencia de canela:2.5:ml'),
('Cucas','Miel de panela:250:g|Bicarbonato de sodio:10:g|Levadura:30:g|Margarina:60:g|Esencia de canela:10:ml|Harina de trigo:500:g'),
('Caracoles','Harina de trigo:1.5:kg|Agua:600:ml|Levadura:60:g|Azúcar:360:g|Margarina:200:g|Sal:5:g|Huevos:4:und'),
('Pan dulce - roscones','Harina de trigo:1:kg|Agua:400:ml|Levadura:40:g|Azúcar:240:g|Margarina:120:g|Sal:5:g|Huevos:2:und|Extracto de piña:5:ml|Extracto de naranja:5:ml'),
('Pan con queso','Harina de trigo:500:g|Agua:50:ml|Levadura:20:g|Azúcar:50:g|Margarina:80:g|Huevos:2:und|Sal:10:g|Queso costeño:250:g'),
('Pan granada','Harina de trigo:500:g|Levadura:20:g|Azúcar:50:g|Margarina:80:g|Huevos:2:und|Sal:10:g'),
('Pan huevito o yema','Harina de trigo:450:g|Fécula:50:g|Polvo de hornear:10:g|Agua:160:ml|Levadura:20:g|Azúcar:50:g|Margarina:50:g|Huevos:2:und|Sal:10:g'),
('Pan de mija o mariquiteño','Harina de trigo:500:g|Levadura:20:g|Azúcar:60:g|Margarina:80:g|Huevos:2:und|Sal:10:g|Mantequilla:120:g|Manteca de cerdo:120:g'),
('Pan chicharrona','Harina de trigo:460:g|Salvado de trigo:60:g|Levadura:20:g|Azúcar:40:g|Sal:10:g|Margarina:30:g|Chicharrón:1:kg|Miga de pan:200:g'),
('Pan hamburgo','Harina de trigo:500:g|Levadura:30:g|Azúcar:50:g'),
('Pan venezolano','Harina de trigo:500:g|Sal:10:g|Azúcar:80:g|Margarina:100:g|Mantequilla:30:g|Huevos:3:und|Levadura:25:g|Jamón:250:g|Uvas pasas:100:g'),
('Pan de banano','Harina de trigo:500:g|Azúcar:500:g|Margarina:500:g|Sal:2.5:g|Bicarbonato de sodio:10:g|Levadura:10:g|Huevos:2:und|Banano:4:und|Manzana:2:und'),
('Pan de centeno','Harina de trigo:500:g|Harina de centeno:200:g|Azúcar:50:g|Sal:10:g|Aceite de oliva:100:ml|Levadura:30:g'),
('Pan de avena','Harina de trigo:500:g|Avena en hojuelas:150:g|Sal:10:g|Azúcar:60:g|Margarina:100:g|Levadura:30:g|Huevos:2:und'),
('Pan integral con miel','Harina de trigo:500:g|Harina integral:100:g|Azúcar:50:g|Sal:10:g|Margarina:50:g|Huevos:2:und|Miel:50:g|Levadura:30:g|Uvas pasas:100:g'),
('Pan integral con salvado','Harina de trigo:460:g|Salvado de trigo:60:g|Agua:150:ml|Levadura:20:g|Azúcar:40:g|Sal:10:g|Margarina:30:g'),
('Pan campesino','Harina de trigo:500:g|Levadura:20:g|Azúcar:50:g|Margarina:120:g|Huevos:1:und|Sal:10:g'),
('Pan cáscara o leche','Harina de trigo:500:g|Agua:240:ml|Levadura:20:g|Azúcar:80:g|Margarina:100:g|Sal:10:g'),
('Pan coco','Harina de trigo:500:g|Polvo de hornear:5:g|Sal:5:g|Agua:40:ml|Azúcar:25:g|Margarina:25:g|Huevos:1:und|Levadura:20:g'),
('Masa para tostadas','Harina de trigo:500:g|Agua:260:ml|Levadura:20:g|Azúcar:50:g|Margarina:40:g|Sal:10:g'),
('Pan molde','Harina de trigo:500:g|Agua:240:ml|Levadura:20:g|Azúcar:60:g|Margarina:60:g|Sal:10:g'),
('Pan de maíz','Harina de trigo:400:g|Harina de maíz:100:g|Levadura:25:g|Azúcar:50:g|Margarina:70:g|Huevos:2:und|Sal:10:g'),
('Pan de hierbas y ajo','Harina de trigo:500:g|Levadura:20:g|Sal:10:g|Azúcar:50:g|Margarina:60:g|Mantequilla:30:g|Agua:100:ml|Ajos:50:g|Finas hierbas:50:g'),
('Masa pan perro / hamburguesa','Harina de trigo:500:g|Agua:260:ml|Levadura:20:g|Azúcar:40:g|Margarina:30:g|Sal:10:g'),
('Pan de Aranda','Harina de trigo:500:g|Sal:10:g|Agua:300:ml|Levadura fresca:15:g|Aceite de oliva:90:ml'),
('Pan ciabatta','Harina de trigo:500:g|Sal:10:g|Levadura fresca:25:g|Azúcar:15:g|Aceite de oliva:20:ml|Agua:300:ml'),
('Pan francés baguette','Harina de trigo:500:g|Agua:300:ml|Sal:10:g|Levadura fresca:25:g'),
('Focaccia','Harina de trigo:500:g|Sal:10:g|Levadura fresca:25:g|Azúcar:30:g|Aceite de oliva:50:ml|Romero:3:g|Tomillo:3:g|Orégano:3:g|Agua:250:ml'),
-- ===== SNACKS =====
('Quiche Lorraine','Masa quebrada de pastelería:1:und|Tocineta:100:g|Huevos:2:und|Crema de leche:150:ml'),
('Galletas saladas','Harina de trigo:450:g|Margarina:250:g|Polvo de hornear:10:g|Sal:10:g|Azúcar:30:g|Levadura:20:g'),
('Galletas parmesanas','Harina de trigo:500:g|Margarina:300:g|Crema de leche:160:ml|Sal:10:g|Yemas de huevo:2:und|Queso parmesano:200:g|Paprika:4:g'),
('Saladitas de comino','Harina de trigo:500:g|Margarina:300:g|Yemas de huevo:3:und|Sal:10:g|Crema de leche:90:ml|Comino:4:g'),
('Empanadas de Cambray','Queso costeño:500:g|Almidón de yuca:250:g|Colmaíz:75:g|Polvo de hornear:2.5:g|Azúcar:30:g|Margarina:30:g|Huevos:1:und|Agua:150:ml'),
('Buñuelos','Queso costeño:500:g|Fécula:250:g|Almidón agrio:125:g|Azúcar:50:g|Huevos:2:und|Promasa amarilla:50:g|Polvo de hornear:10:g'),
('Caliéntanos','Harina de trigo:500:g|Agua:160:ml|Sal:5:g|Polvo de hornear:10:g|Levadura:20:g|Azúcar:65:g|Margarina:160:g|Huevos:1:und|Miga de pan:250:g|Queso costeño:250:g'),
('Pan de bono','Queso costeño:500:g|Fécula:90:g|Almidón agrio:375:g|Azúcar:50:g|Margarina:50:g|Huevos:2:und'),
('Pan de yuca bogotano','Queso costeño:500:g|Almidón agrio:500:g|Huevos:1:und|Harina de maíz:50:g'),
('Palitroques','Margarina:125:g|Azúcar:65:g|Sal:5:g|Levadura:20:g|Huevos:1:und|Harina de trigo:450:g|Fécula:100:g|Leche en polvo:30:g|Leche:300:ml'),
('Torcidos de sal','Harina de trigo:500:g|Leche en polvo:30:g|Sal:15:g|Azúcar:60:g|Margarina:125:g|Polvo de hornear:15:g|Levadura:30:g|Huevos:2:und'),
('Palos de queso','Harina de trigo:500:g|Azúcar:25:g|Sal:12:g|Margarina:60:g|Levadura:10:g|Huevos:2:und|Queso campesino:250:g'),
('Empanadas tucumanas','Harina de trigo:500:g|Margarina:125:g|Sal:10:g|Aceite vegetal:125:ml|Cebolla blanca:200:g|Pimentón:100:g|Ají picante:10:g|Carne de res molida:250:g|Vinagre:10:ml|Comino:10:g|Uvas pasas:150:g|Huevos:4:und'),
('Empanadas chilenas','Harina de trigo:500:g|Polvo de hornear:10:g|Huevos:1:und|Margarina:100:g|Sal:10:g|Carne de res molida:250:g|Cebolla blanca:200:g|Aceite vegetal:50:ml|Ajos:15:g|Uvas pasas:100:g')
) AS r(producto, comps),
LATERAL unnest(string_to_array(r.comps, '|')) AS c;

-- ---------------------------------------------------------------------
-- 6) Líneas listas para cargar: nombre homologado, tanda de intermedio
--    convertida a su unidad, y líneas del mismo componente sumadas
--    (ej: Masa brisée = 1 huevo + 2 yemas → 3 huevos).
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_linea ON COMMIT DROP AS
SELECT producto, componente, es_intermedio, unidad, sum(cantidad_tanda) AS cantidad_tanda
FROM (
    SELECT r.producto,
           COALESCE(ti.nombre, e.insumo, r.componente)                  AS componente,
           ti.nombre IS NOT NULL                                         AS es_intermedio,
           CASE WHEN ti.nombre IS NOT NULL AND r.unidad = 'und'
                THEN r.cantidad * ti.rendimiento * 1000                  -- una tanda del intermedio, en g o ml
                WHEN r.unidad IN ('kg', 'L') THEN r.cantidad * 1000
                ELSE r.cantidad END                                      AS cantidad_tanda,
           CASE WHEN ti.nombre IS NOT NULL AND r.unidad = 'und'
                THEN CASE ti.unidad WHEN 'kg' THEN 'g' WHEN 'L' THEN 'ml' END
                WHEN r.unidad = 'kg' THEN 'g'
                WHEN r.unidad = 'L'  THEN 'ml'
                ELSE r.unidad END                                        AS unidad
    FROM tmp_receta r
    LEFT JOIN tmp_producto     ti ON lower(ti.nombre) = lower(r.componente) AND ti.tipo = 'intermedio'
    LEFT JOIN tmp_equivalencia e  ON lower(e.receta)  = lower(r.componente)
) l
GROUP BY producto, componente, es_intermedio, unidad;

-- ---------------------------------------------------------------------
-- 7) Validaciones: si algo no cuadra, aborta y dice qué corregir
-- ---------------------------------------------------------------------
DO $$
DECLARE faltan text;
BEGIN
    SELECT string_agg(p.nombre, ', ') INTO faltan
    FROM tmp_producto p
    WHERE EXISTS (SELECT 1 FROM tb_producto x WHERE lower(x.nombre) = lower(p.nombre));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Estos productos ya existen en tb_producto: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT p.categoria, ', ') INTO faltan
    FROM tmp_producto p
    WHERE NOT EXISTS (SELECT 1 FROM tb_categorias c
                      WHERE lower(c.nombre) = lower(p.categoria) AND c.tipo IN ('producto', 'ambos'));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Categorías de producto que no existen: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT unidad, ', ') INTO faltan
    FROM (SELECT unidad FROM tmp_producto UNION SELECT unidad FROM tmp_linea) x
    WHERE NOT EXISTS (SELECT 1 FROM tb_unidad_medida u WHERE u.abreviatura = x.unidad);
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Unidades que no existen en tb_unidad_medida: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT f, ', ') INTO faltan
    FROM tmp_producto p, LATERAL unnest(string_to_array(p.franjas, '|')) AS f
    WHERE NOT EXISTS (SELECT 1 FROM tb_horario h WHERE h.descripcion = trim(f));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Franjas que no existen en tb_horario: %', faltan;
    END IF;

    SELECT string_agg(nombre, ', ') INTO faltan
    FROM tmp_producto WHERE automatica <> (franjas IS NOT NULL);
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Producción automática y franjas no cuadran en: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT r.producto, ', ') INTO faltan
    FROM tmp_receta r
    WHERE NOT EXISTS (SELECT 1 FROM tmp_producto p WHERE lower(p.nombre) = lower(r.producto));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Recetas de productos que no están en tmp_producto: %', faltan;
    END IF;

    SELECT string_agg(DISTINCT l.componente, ', ') INTO faltan
    FROM tmp_linea l
    WHERE NOT l.es_intermedio
      AND NOT EXISTS (SELECT 1 FROM tb_insumo i WHERE lower(i.nombre) = lower(l.componente));
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Insumos que no existen en tb_insumo: %', faltan;
    END IF;

    -- La unidad de la línea debe ser de la misma familia que la del componente
    -- (peso: g/kg · volumen: ml/L · unidades: und)
    SELECT string_agg(l.producto || ' → ' || l.componente || ' (' || l.unidad || ' vs ' || uc.unidad || ')', '; ') INTO faltan
    FROM tmp_linea l
    JOIN (
        SELECT lower(i.nombre) AS nombre, u.abreviatura AS unidad
        FROM tb_insumo i JOIN tb_unidad_medida u ON u.id_unidad_medida = i.id_unidad_medida
        UNION ALL
        SELECT lower(nombre), unidad FROM tmp_producto WHERE tipo = 'intermedio'
    ) uc ON uc.nombre = lower(l.componente)
    WHERE CASE WHEN l.unidad  IN ('g', 'kg') THEN 'peso' WHEN l.unidad  IN ('ml', 'L') THEN 'volumen' ELSE l.unidad END
       <> CASE WHEN uc.unidad IN ('g', 'kg') THEN 'peso' WHEN uc.unidad IN ('ml', 'L') THEN 'volumen' ELSE uc.unidad END;
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Unidades que no cuadran con la del componente: %', faltan;
    END IF;

    -- Un mismo componente no puede quedar dos veces en una receta (con unidades distintas)
    SELECT string_agg(DISTINCT producto || ' → ' || componente, '; ') INTO faltan
    FROM tmp_linea GROUP BY producto, componente HAVING count(*) > 1;
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION 'Componentes repetidos con unidades distintas: %', faltan;
    END IF;

    -- Aviso (no aborta): productos sin receta
    SELECT string_agg(p.nombre, ', ') INTO faltan
    FROM tmp_producto p
    WHERE NOT EXISTS (SELECT 1 FROM tmp_receta r WHERE lower(r.producto) = lower(p.nombre));
    IF faltan IS NOT NULL THEN
        RAISE NOTICE 'Productos sin receta (quedan marcados "sin receta"): %', faltan;
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 8) Productos
--    Terminados: vendibles, precio 1 e imagen de ejemplo (PLACEHOLDER),
--                inactivos hasta que se les ponga precio e imagen reales.
--    Intermedios: no vendibles, precio 0, sin imagen, activos.
-- ---------------------------------------------------------------------
INSERT INTO tb_producto
    (nombre, precio, stock_actual, stock_minimo, min_produccion, max_produccion,
     estado, tipo, vendible, requiere_produccion, tiempo_produccion,
     produccion_automatica, url_imagen, id_categoria, id_unidad_medida)
SELECT p.nombre,
       CASE WHEN p.tipo = 'terminado' THEN 1 ELSE 0 END,
       0,
       0,
       p.min_prod,
       CASE WHEN p.unidad = 'und' THEN 100 ELSE 20 END,
       p.tipo = 'intermedio',
       p.tipo,
       p.tipo = 'terminado',
       true,
       p.tiempo,
       p.automatica,
       CASE WHEN p.tipo = 'terminado' THEN 'https://placehold.co/600x400?text=Producto' END,
       c.id_categoria,
       u.id_unidad_medida
FROM tmp_producto p
JOIN tb_categorias    c ON lower(c.nombre) = lower(p.categoria) AND c.tipo IN ('producto', 'ambos')
JOIN tb_unidad_medida u ON u.abreviatura = p.unidad;

-- ---------------------------------------------------------------------
-- 9) Franjas de la producción automática
-- ---------------------------------------------------------------------
INSERT INTO tb_producto_horario (id_producto, id_horario)
SELECT pr.id_producto, h.id_horario
FROM tmp_producto p
CROSS JOIN LATERAL unnest(string_to_array(p.franjas, '|')) AS f
JOIN tb_producto pr ON lower(pr.nombre) = lower(p.nombre)
JOIN tb_horario  h  ON h.descripcion = trim(f)
WHERE p.automatica;

-- ---------------------------------------------------------------------
-- 10) Recetas por unidad: cantidad de la tanda ÷ rendimiento del producto
-- ---------------------------------------------------------------------
INSERT INTO tb_detalle_fichas
    (id_producto, id_insumo, id_producto_componente, cantidad, id_unidad_medida)
SELECT pr.id_producto,
       i.id_insumo,
       pc.id_producto,
       greatest(round(l.cantidad_tanda / p.rendimiento, 3), 0.001),
       u.id_unidad_medida
FROM tmp_linea l
JOIN tmp_producto     p  ON lower(p.nombre)  = lower(l.producto)
JOIN tb_producto      pr ON lower(pr.nombre) = lower(l.producto)
LEFT JOIN tb_producto pc ON l.es_intermedio AND lower(pc.nombre) = lower(l.componente)
LEFT JOIN tb_insumo   i  ON NOT l.es_intermedio AND lower(i.nombre) = lower(l.componente)
JOIN tb_unidad_medida u  ON u.abreviatura = l.unidad;

COMMIT;
