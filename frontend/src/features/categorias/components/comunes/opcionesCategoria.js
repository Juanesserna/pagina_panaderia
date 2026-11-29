// Tipos y estados de las categorías (valores exactos que usa el mock)
export const TIPOS_CATEGORIA = ['Producto', 'Insumo', 'Ambos']
export const ESTADOS_CATEGORIA = ['Activa', 'Inactiva']

// Textos del filtro "sin filtrar"
export const FILTRO_TODOS_TIPOS = 'Todos los tipos'
export const FILTRO_TODAS_ESTADOS = 'Todas'

// Helper compartido: convierte una lista de strings en opciones { value, label }
export const aOpciones = (lista) => lista.map((valor) => ({ value: valor, label: valor }))

// Opciones base (formulario)
export const OPCIONES_TIPO = aOpciones(TIPOS_CATEGORIA)
export const OPCIONES_ESTADO = aOpciones(ESTADOS_CATEGORIA)

// Opciones para filtros (incluyen la opción "sin filtrar")
export const OPCIONES_TIPO_FILTRO = [
  { value: FILTRO_TODOS_TIPOS, label: FILTRO_TODOS_TIPOS },
  ...OPCIONES_TIPO,
]
export const OPCIONES_ESTADO_FILTRO = [
  { value: FILTRO_TODAS_ESTADOS, label: FILTRO_TODAS_ESTADOS },
  ...OPCIONES_ESTADO,
]

// Variante de StatusBadge según el estado (mismo criterio que productos)
export const varianteEstadoCategoria = (estado) => (estado === 'Activa' ? 'success' : 'danger')

// Variante de StatusBadge según el tipo
export const varianteTipoCategoria = (tipo) => {
  if (tipo === 'Insumo') return 'warning'
  if (tipo === 'Ambos') return 'process'
  return 'info'
}