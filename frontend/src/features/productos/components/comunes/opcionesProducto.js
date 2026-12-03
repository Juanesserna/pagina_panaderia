// Estados que se muestran y se pueden filtrar. "Agotado" no se guarda: el backend lo calcula cuando el stock llega a cero
export const ESTADOS_PRODUCTO = ['Activo', 'Inactivo', 'Agotado']

// Estados que el gerente puede asignar manualmente
export const ESTADOS_EDITABLES = ['Activo', 'Inactivo']

// Unidades de medida (mismas abreviaturas que tb_unidad_medida)
export const UNIDADES_PRODUCTO = [
  { value: 'und', label: 'Unidad (und)' },
  { value: 'kg', label: 'Kilogramo (kg)' },
  { value: 'g', label: 'Gramo (g)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'ml', label: 'Mililitro (ml)' },
]

// Franjas de producción automática (mismos valores que tb_horario)
export const FRANJAS_PRODUCCION = ['Mañana', 'Media mañana', 'Tarde', 'Media tarde', 'Noche']

// Tipos de producto (valor que viaja al backend y texto que se muestra)
export const TIPOS_PRODUCTO = [
  { value: 'TERMINADO', label: 'Terminado' },
  { value: 'INTERMEDIO', label: 'Intermedio' },
]

export const etiquetaTipo = (tipo) => (tipo === 'INTERMEDIO' ? 'Intermedio' : 'Terminado')

// Devuelve la variante de StatusBadge según el estado del producto
export const varianteEstadoProducto = (estado) => {
  if (estado === 'Activo') return 'success'
  if (estado === 'Agotado') return 'warning'
  return 'danger' // Inactivo
}
