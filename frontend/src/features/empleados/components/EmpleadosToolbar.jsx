import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'
import { Filter, X, Plus } from 'lucide-react'

import { Button, SearchInput, Select } from '@shared/ui'
const OPCIONES_ESTADO = [
  { value: 'Todos', label: 'Todos los estados' },
  { value: 'Activo', label: 'Activo' },
  { value: 'Inactivo', label: 'Inactivo' },
]

const OPCIONES_CUENTA = [
  { value: 'Todos', label: 'Todas las cuentas' },
  { value: 'Con cuenta', label: 'Con cuenta vinculada' },
  { value: 'Sin cuenta', label: 'Sin cuenta vinculada' },
]

// Campo reutilizable para los filtros.
function CampoFiltro({ label, value, onChange, options }) {
  return (
    <Box sx={{ width: { xs: '100%', sm: 220 } }}>
      <Typography
        variant="overline"
        component="div"
        color="text.secondary"
      >
        {label}
      </Typography>

      <Select
        fullWidth
        value={value}
        onChange={e => onChange(e.target.value)}
        options={options}
      />
    </Box>
  )
}

export default function EmpleadosToolbar({
  search,
  onSearchChange,
  onNuevoEmpleado,
  filtersOpen,
  onToggleFilters,
  estadoFiltro,
  onEstadoFiltroChange,
  cuentaFiltro,
  onCuentaFiltroChange,
  hayFiltrosActivos,
  onLimpiarFiltros,
}) {
  return (
    <Box>
      {/* Encabezado y acciones principales. */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
          px: 2.5,
          py: 2,
        }}
      >
        <Typography variant="h5" color="text.primary">
          Gestión de empleados
        </Typography>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            flexWrap: 'wrap',
          }}
        >
          <SearchInput
            placeholder="Buscar por ID, nombre, documento o teléfono..."
            value={search}
            onChange={e => onSearchChange(e.target.value)}
          />

          {onNuevoEmpleado && (
            <Button
              size="toolbar"
              leftIcon={<Plus size={16} />}
              onClick={onNuevoEmpleado}
            >
              Crear empleado
            </Button>
          )}

          <Button
            size="toolbar"
            variant="secondary"
            leftIcon={<Filter size={16} />}
            onClick={onToggleFilters}
          >
            {filtersOpen ? 'Ocultar filtros' : 'Filtrar'}
          </Button>
        </Box>
      </Box>

      {/* Panel de filtros. */}
      {filtersOpen && (
        <Box
          sx={{
            bgcolor: 'background.alt',
            borderTop: '1px solid',
            borderColor: 'divider',
            px: 2.5,
            py: 1.5,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 2,
            flexWrap: 'wrap',
          }}
        >
          <CampoFiltro
            label="Estado laboral"
            value={estadoFiltro}
            onChange={onEstadoFiltroChange}
            options={OPCIONES_ESTADO}
          />

          <CampoFiltro
            label="Cuenta vinculada"
            value={cuentaFiltro}
            onChange={onCuentaFiltroChange}
            options={OPCIONES_CUENTA}
          />

          {hayFiltrosActivos && (
            <Link
              component="button"
              type="button"
              onClick={onLimpiarFiltros}
              underline="none"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
                mb: 1,
                '&:hover': {
                  color: 'primary.main',
                },
              }}
            >
              <X size={16} />
              Limpiar filtros
            </Link>
          )}
        </Box>
      )}
    </Box>
  )
}
