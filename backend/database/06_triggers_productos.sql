-- =====================================================================
-- Al Horno · Triggers y vista del módulo Productos (PostgreSQL / Supabase)
-- Base: script del encargado de Productos, adaptado a la BD actual.
-- Ejecutar DESPUÉS de 05_productos_recetas.sql (no revalida lo ya cargado).
--
-- El backend ya aplica estas reglas; los triggers son el respaldo para que
-- la base nunca quede inconsistente aunque alguien escriba directo en ella.
--
-- Qué cambió respecto al script original:
--   · Sin código PT/PI ni sus secuencias.
--   · estado boolean (true = activo); tipo en minúscula.
--   · No vendible → precio 0 (la columna es obligatoria).
--   · Las reglas que ya son CHECK en la tabla (tipo válido, mínimo/máximo
--     de producción, cantidad > 0, componente de sí mismo) no se repiten.
--   · Nuevo: producción automática ⇔ al menos una franja, y unidades de la
--     receta compatibles con la del insumo o intermedio.
--   · El borrado ya elimina la receta por ON DELETE CASCADE.
--   · Unidades (validado 2026-12-08): el stock de insumos y productos se
--     maneja en kg (sólidos), L (líquidos) o und; la ficha técnica es por
--     unidad de producto, así que sus líneas van en g, ml o und. La orden de
--     producción multiplica y muestra kg o L cuando la cantidad lo amerita.
-- =====================================================================
BEGIN;

-- Familia de una unidad: peso (g, kg), volumen (ml, L) o und
CREATE OR REPLACE FUNCTION fn_familia_unidad(p_id_unidad integer) RETURNS text AS $$
    SELECT CASE WHEN abreviatura IN ('g', 'kg') THEN 'peso'
                WHEN abreviatura IN ('ml', 'L') THEN 'volumen'
                ELSE abreviatura END
    FROM tb_unidad_medida WHERE id_unidad_medida = p_id_unidad;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION fn_abreviatura_unidad(p_id_unidad integer) RETURNS text AS $$
    SELECT abreviatura FROM tb_unidad_medida WHERE id_unidad_medida = p_id_unidad;
$$ LANGUAGE sql STABLE;

-- ---------------------------------------------------------------------
-- 0) Stock de insumos en kg, L o und
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_insumo_unidad_validar() RETURNS trigger AS $$
BEGIN
    IF fn_abreviatura_unidad(NEW.id_unidad_medida) NOT IN ('kg', 'L', 'und') THEN
        RAISE EXCEPTION 'El insumo se maneja en kg, L o und (g y ml son solo para la ficha técnica)';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_insumo_unidad ON tb_insumo;
CREATE TRIGGER trg_insumo_unidad
    BEFORE INSERT OR UPDATE OF id_unidad_medida ON tb_insumo
    FOR EACH ROW EXECUTE FUNCTION fn_insumo_unidad_validar();

-- ---------------------------------------------------------------------
-- 1) Validaciones de tb_producto
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_producto_validar() RETURNS trigger AS $$
DECLARE
    v_usan text;
BEGIN
    -- El tipo no se puede modificar
    IF TG_OP = 'UPDATE' AND NEW.tipo <> OLD.tipo THEN
        RAISE EXCEPTION 'El tipo del producto no puede modificarse';
    END IF;

    -- El stock del producto se maneja en kg, L o und
    IF fn_abreviatura_unidad(NEW.id_unidad_medida) NOT IN ('kg', 'L', 'und') THEN
        RAISE EXCEPTION 'El producto se maneja en kg, L o und (g y ml son solo para la ficha técnica)';
    END IF;

    -- Terminado = siempre vendible
    IF NEW.tipo = 'terminado' THEN
        NEW.vendible := true;
    END IF;

    -- Vendible exige precio > 0 e imagen; no vendible no lleva ninguno
    IF NEW.vendible THEN
        IF NEW.precio IS NULL OR NEW.precio <= 0 THEN
            RAISE EXCEPTION 'El precio de venta debe ser mayor a cero';
        END IF;
        IF NEW.url_imagen IS NULL OR trim(NEW.url_imagen) = '' THEN
            RAISE EXCEPTION 'La imagen (URL) es obligatoria para productos vendibles';
        END IF;
    ELSE
        NEW.precio := 0;
        NEW.url_imagen := NULL;
    END IF;

    -- Solo un producto que se fabrica puede tener producción automática
    IF NEW.produccion_automatica AND NOT NEW.requiere_produccion THEN
        RAISE EXCEPTION 'Solo un producto que requiere producción puede tener producción automática';
    END IF;

    -- No inactivar un intermedio usado en recetas de productos activos
    IF TG_OP = 'UPDATE' AND NOT NEW.estado AND OLD.estado THEN
        SELECT string_agg(DISTINCT p.nombre, ', ') INTO v_usan
        FROM tb_detalle_fichas f
        JOIN tb_producto p ON p.id_producto = f.id_producto
        WHERE f.id_producto_componente = OLD.id_producto
          AND p.estado;
        IF v_usan IS NOT NULL THEN
            RAISE EXCEPTION 'No se puede inactivar "%": lo usan los productos activos: %', OLD.nombre, v_usan;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_producto_validar ON tb_producto;
CREATE TRIGGER trg_producto_validar
    BEFORE INSERT OR UPDATE ON tb_producto
    FOR EACH ROW EXECUTE FUNCTION fn_producto_validar();

-- ---------------------------------------------------------------------
-- 2) Producción automática ⇔ al menos una franja.
--    Se revisa al confirmar la transacción (DEFERRED), porque el producto
--    y sus franjas se guardan en sentencias distintas.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_producto_franjas_validar() RETURNS trigger AS $$
DECLARE
    v_id         integer;
    v_nombre     text;
    v_automatica boolean;
    v_franjas    integer;
BEGIN
    v_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_producto ELSE NEW.id_producto END;

    SELECT nombre, produccion_automatica INTO v_nombre, v_automatica
    FROM tb_producto WHERE id_producto = v_id;
    IF NOT FOUND THEN
        RETURN NULL;   -- el producto se eliminó
    END IF;

    SELECT count(*) INTO v_franjas FROM tb_producto_horario WHERE id_producto = v_id;

    IF v_automatica AND v_franjas = 0 THEN
        RAISE EXCEPTION 'La producción automática de "%" necesita al menos una franja horaria', v_nombre;
    END IF;
    IF NOT v_automatica AND v_franjas > 0 THEN
        RAISE EXCEPTION '"%" no tiene producción automática y no puede tener franjas', v_nombre;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_producto_franjas ON tb_producto;
CREATE CONSTRAINT TRIGGER trg_producto_franjas
    AFTER INSERT OR UPDATE OF produccion_automatica ON tb_producto
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_producto_franjas_validar();

DROP TRIGGER IF EXISTS trg_horario_franjas ON tb_producto_horario;
CREATE CONSTRAINT TRIGGER trg_horario_franjas
    AFTER INSERT OR DELETE ON tb_producto_horario
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_producto_franjas_validar();

-- ---------------------------------------------------------------------
-- 3) Validaciones de cada línea de receta
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_ficha_validar() RETURNS trigger AS $$
DECLARE
    v_tipo_padre  text;
    v_tipo_comp   text;
    v_activo_comp boolean;
    v_unidad_comp integer;
BEGIN
    SELECT tipo INTO v_tipo_padre FROM tb_producto WHERE id_producto = NEW.id_producto;

    IF NEW.id_producto_componente IS NOT NULL THEN
        IF v_tipo_padre = 'intermedio' THEN
            RAISE EXCEPTION 'Un producto intermedio solo puede usar insumos como componentes';
        END IF;

        SELECT tipo, estado, id_unidad_medida INTO v_tipo_comp, v_activo_comp, v_unidad_comp
        FROM tb_producto WHERE id_producto = NEW.id_producto_componente;

        IF v_tipo_comp <> 'intermedio' THEN
            RAISE EXCEPTION 'Un producto terminado no puede usarse como componente';
        END IF;
        IF NOT v_activo_comp THEN
            RAISE EXCEPTION 'El producto intermedio componente debe estar activo';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM tb_detalle_fichas WHERE id_producto = NEW.id_producto_componente) THEN
            RAISE EXCEPTION 'El producto intermedio componente no tiene receta';
        END IF;
    ELSE
        SELECT id_unidad_medida INTO v_unidad_comp FROM tb_insumo WHERE id_insumo = NEW.id_insumo;
    END IF;

    -- La ficha es por unidad de producto: sus cantidades van en g, ml o und
    IF fn_abreviatura_unidad(NEW.id_unidad_medida) NOT IN ('g', 'ml', 'und') THEN
        RAISE EXCEPTION 'La ficha técnica se escribe en g, ml o und (es por unidad de producto)';
    END IF;

    -- La unidad de la línea debe ser de la misma familia que la del componente
    IF fn_familia_unidad(NEW.id_unidad_medida) <> fn_familia_unidad(v_unidad_comp) THEN
        RAISE EXCEPTION 'La unidad de la línea no es compatible con la del componente (peso: g/kg · volumen: ml/L · und)';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ficha_validar ON tb_detalle_fichas;
CREATE TRIGGER trg_ficha_validar
    BEFORE INSERT OR UPDATE ON tb_detalle_fichas
    FOR EACH ROW EXECUTE FUNCTION fn_ficha_validar();

-- ---------------------------------------------------------------------
-- 4) Eliminar producto: bloquea si es componente de otros
--    (su receta y sus franjas se borran solas por ON DELETE CASCADE)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_producto_borrar() RETURNS trigger AS $$
DECLARE
    v_usan text;
BEGIN
    SELECT string_agg(DISTINCT p.nombre, ', ') INTO v_usan
    FROM tb_detalle_fichas f
    JOIN tb_producto p ON p.id_producto = f.id_producto
    WHERE f.id_producto_componente = OLD.id_producto;

    IF v_usan IS NOT NULL THEN
        RAISE EXCEPTION 'No se puede eliminar "%": es componente de: %', OLD.nombre, v_usan;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_producto_borrar ON tb_producto;
CREATE TRIGGER trg_producto_borrar
    BEFORE DELETE ON tb_producto
    FOR EACH ROW EXECUTE FUNCTION fn_producto_borrar();

-- ---------------------------------------------------------------------
-- 5) Vista para el listado: estado mostrado, "insumo" (no vendible)
--    y "sin receta" (solo para los que se fabrican)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_producto_listado AS
SELECT p.id_producto,
       p.nombre,
       c.nombre AS categoria,
       p.tipo,
       p.vendible,
       u.abreviatura AS unidad,
       p.stock_actual,
       p.stock_minimo,
       p.precio,
       CASE WHEN NOT p.estado                     THEN 'Inactivo'
            WHEN p.stock_actual <= 0              THEN 'Agotado'
            WHEN p.stock_actual <= p.stock_minimo THEN 'Stock bajo'
            ELSE 'Activo' END AS estado,
       (NOT p.vendible) AS es_insumo,
       p.requiere_produccion
         AND NOT EXISTS (SELECT 1 FROM tb_detalle_fichas f WHERE f.id_producto = p.id_producto) AS sin_receta
FROM tb_producto p
JOIN tb_categorias    c ON c.id_categoria     = p.id_categoria
JOIN tb_unidad_medida u ON u.id_unidad_medida = p.id_unidad_medida;

COMMIT;
