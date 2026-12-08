import { ValidationError } from '../shared/errors.js'

// Insumos (tb_insumo). Reglas validadas el 2026-12-08:
//  · Nombre obligatorio y único (sin importar mayúsculas ni espacios de más).
//  · Categoría de tipo Insumo o Ambos, y activa al asignarla.
//  · Unidad de stock: kg, L o und (g y ml solo se usan en las recetas).
//  · La unidad no cambia si el insumo ya tiene compras o se usa en recetas.
//  · Con compras o recetas no se elimina: se desactiva.
//  · El stock es la suma de lo disponible en sus lotes (de compras no anuladas); no se edita a mano.
export const MAX_NOMBRE_INSUMO = 120
export const UNIDADES_STOCK = ['kg', 'L', 'und']
export const TIPOS_CATEGORIA_INSUMO = ['insumo', 'ambos']
const MAX_STOCK_MINIMO = 999_999_999

export const normalizarNombreInsumo = (nombre) => String(nombre ?? '').trim().replace(/\s+/g, ' ')
export const claveNombreInsumo = (nombre) => normalizarNombreInsumo(nombre).toLocaleLowerCase('es')

const redondear = (n) => Math.round(n * 1000) / 1000

// Stock actual: lo disponible en los lotes que no son de compras anuladas
export const calcularStock = (lotes = []) =>
  redondear(lotes.filter((l) => !l.anulado).reduce((suma, l) => suma + Number(l.cantidadDisponible), 0))

// Valida y deja listos los datos propios del insumo (la categoría y la unidad se revisan en el caso de uso)
export function prepararInsumo({ nombre, idCategoria, idUnidadMedida, stockMinimo = 0, activo = true }) {
  const limpio = normalizarNombreInsumo(nombre)
  if (!limpio) throw new ValidationError('El nombre del insumo es obligatorio')
  if (limpio.length > MAX_NOMBRE_INSUMO) {
    throw new ValidationError(`El nombre no puede pasar de ${MAX_NOMBRE_INSUMO} caracteres`)
  }
  if (!Number.isInteger(Number(idCategoria)) || Number(idCategoria) <= 0) {
    throw new ValidationError('La categoría es obligatoria')
  }
  if (!Number.isInteger(Number(idUnidadMedida)) || Number(idUnidadMedida) <= 0) {
    throw new ValidationError('La unidad de medida es obligatoria')
  }
  const minimo = Number(stockMinimo)
  if (!Number.isFinite(minimo) || minimo < 0 || minimo > MAX_STOCK_MINIMO) {
    throw new ValidationError('El stock mínimo debe ser un número mayor o igual a 0')
  }
  return {
    nombre: limpio,
    idCategoria: Number(idCategoria),
    idUnidadMedida: Number(idUnidadMedida),
    stockMinimo: redondear(minimo),
    activo: Boolean(activo),
  }
}
