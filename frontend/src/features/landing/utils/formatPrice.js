// 4500 → "$4.500"
export function formatPrice(p) {
  return `$${p.toLocaleString('es-CO')}`
}
