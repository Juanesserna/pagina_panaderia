// Unidades de medida de la panadería (validado con el cliente el 2026-12-08):
//  - El stock de insumos y productos se maneja en kg (sólidos), L (líquidos) o und.
//  - La ficha técnica es POR UNIDAD de producto: sus cantidades son pequeñas y van en g, ml o und.
//  - La orden de producción multiplica la ficha por la cantidad: si llega a 1000 g o 1000 ml,
//    se muestra en kg o L.

export const UNIDADES_STOCK = ['kg', 'L', 'und']
export const UNIDADES_FICHA = ['g', 'ml', 'und']

// Unidad en la que se escribe la ficha para un componente que se maneja en `unidad` (kg → g, L → ml)
const FICHA_DE = { kg: 'g', g: 'g', L: 'ml', l: 'ml', ml: 'ml', und: 'und' }
export const unidadFicha = (unidad) => FICHA_DE[unidad] ?? unidad

// 2500 g → { cantidad: 2.5, unidad: 'kg' } · 300 ml → sin cambio
export const cantidadLegible = (cantidad, unidad) => {
  const n = Number(cantidad) || 0
  if (unidad === 'g' && Math.abs(n) >= 1000) return { cantidad: n / 1000, unidad: 'kg' }
  if (unidad === 'ml' && Math.abs(n) >= 1000) return { cantidad: n / 1000, unidad: 'L' }
  return { cantidad: n, unidad }
}

// 2.5 → "2.5" · 0.125 → "0.125" · 3 → "3" (hasta 3 decimales, sin ceros de más)
export const formatearCantidad = (cantidad) => {
  const n = Number(cantidad) || 0
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, '')
}

// (2500, 'g') → "2.5 kg"
export const textoCantidad = (cantidad, unidad) => {
  const legible = cantidadLegible(cantidad, unidad)
  return `${formatearCantidad(legible.cantidad)} ${legible.unidad}`
}
