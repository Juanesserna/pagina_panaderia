// Pesos colombianos sin decimales: 48500 → "$48.500"
export const formatearMoneda = (valor) =>
  `$${(Number(valor) || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 })}`
