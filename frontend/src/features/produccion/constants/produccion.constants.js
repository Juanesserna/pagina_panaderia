export const PAGE_SIZE = 6

// Variante de StatusBadge por estado de la orden.
export const estadoVariant = {
  completado: 'success',
  'en proceso': 'process',
  pendiente: 'warning',
  cancelado: 'danger',
}

export const estadoOptions = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en proceso', label: 'En proceso' },
  { value: 'completado', label: 'Completado' },
  { value: 'cancelado', label: 'Cancelado' },
]

// Estados de cada producto dentro de una orden. El estado de la orden se calcula a partir de ellos.
export const estadoProductoOptions = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en proceso', label: 'En proceso' },
  { value: 'completado', label: 'Completado' },
]

export const origenOptions = [
  { value: 'Manual', label: 'Manual' },
  { value: 'Automatica', label: 'Automática' },
]

// El retraso es un indicador aparte: no es un estado y se combina con cualquiera de ellos.
export const retrasoOptions = [
  { value: 'retrasada', label: 'Retrasadas' },
  { value: 'a tiempo', label: 'A tiempo' },
]
