// Estados que se muestran y se pueden filtrar. "Agotado" y "Stock bajo" no se guardan: el backend los calcula
// (stock en cero / stock en o por debajo del mínimo)
export const ESTADOS_PRODUCTO = ['Activo', 'Stock bajo', 'Agotado', 'Inactivo']

// Estados que el gerente puede asignar manualmente
export const ESTADOS_EDITABLES = ['Activo', 'Inactivo']

// Unidades de medida (mismas abreviaturas que tb_unidad_medida).
// La panadería solo usa: L para líquidos, kg para sólidos y und para cantidades de producto.
export const UNIDADES_PRODUCTO = [
  { value: 'und', label: 'Unidad (und)' },
  { value: 'kg', label: 'Kilogramo (kg)' },
  { value: 'L', label: 'Litro (L)' },
]

// Franjas de producción automática (mismos valores y horas que tb_horario)
export const FRANJAS_PRODUCCION = ['Mañana', 'Media mañana', 'Tarde', 'Atardecer', 'Noche']
export const HORA_FRANJA = {
  Mañana: '6:00 a. m.',
  'Media mañana': '10:00 a. m.',
  Tarde: '1:00 p. m.',
  Atardecer: '4:00 p. m.',
  Noche: '6:00 p. m.',
}

// Tipos de producto (valor que viaja al backend y texto que se muestra)
export const TIPOS_PRODUCTO = [
  { value: 'TERMINADO', label: 'Terminado' },
  { value: 'INTERMEDIO', label: 'Intermedio' },
]

export const etiquetaTipo = (tipo) => (tipo === 'INTERMEDIO' ? 'Intermedio' : 'Terminado')

// Devuelve la variante de StatusBadge según el estado del producto
export const varianteEstadoProducto = (estado) => {
  if (estado === 'Activo') return 'success'
  if (estado === 'Stock bajo') return 'warning'
  if (estado === 'Agotado') return 'danger'
  return 'danger' // Inactivo
}
