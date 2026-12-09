import { useState } from 'react'
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material'
import { IconChevronUp, IconChevronDown } from '@tabler/icons-react'
import { Button } from '@shared/ui'
import HeaderLabel from './comunes/HeaderLabel'
import { HEADER_SX, EMPTY_STATE_SX } from './comunes/tablaEstilos'
import FilaCategoria from './FilaCategoria'

const COLUMNAS = [
  { titulo: 'ID', ancho: 90, columna: 'id' },
  { titulo: 'IMAGEN', ancho: 100 },
  { titulo: 'CATEGORÍA', ancho: 280, columna: 'nombre' },
  { titulo: 'TIPO', ancho: 200, columna: 'tipo' },
  { titulo: 'ESTADO', ancho: 120, columna: 'estado' },
]

// Encabezado ordenable (mismo patrón que ProductosTable)
function SortableHeader({ nombre, columna, sortConfig, onSort }) {
  const theme = useTheme()
  const isActive = sortConfig.column === columna
  const direction = sortConfig.direction

  const colorUp = isActive && direction === 'asc' ? theme.palette.primary.main : theme.palette.text.secondary
  const colorDown =
    isActive && direction === 'desc' ? theme.palette.primary.main : theme.palette.text.secondary

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.35,
        cursor: 'pointer',
        userSelect: 'none',
      }}
      onClick={() => onSort(columna)}
    >
      <Typography component="span" variant="overline" sx={{ color: theme.palette.text.secondary }}>
        {nombre}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        <IconChevronUp size={12} color={colorUp} />
        <IconChevronDown size={12} color={colorDown} />
      </Box>
    </Box>
  )
}

const direccionAriaSort = (sortConfig, columna) => {
  if (sortConfig.column !== columna) return 'none'
  return sortConfig.direction === 'asc' ? 'ascending' : 'descending'
}

export default function CategoriasTable({
  categorias,
  totalCategorias,
  onCambiarEstado,
  onEditar,
  onEliminar,
  onCrear,
  onLimpiarFiltros,
}) {
  const hayCategorias = totalCategorias > 0
  const estaVacio = categorias.length === 0
  // Orden por defecto: alfabético por nombre ascendente
  const [sortConfig, setSortConfig] = useState({ column: 'nombre', direction: 'asc' })

  const handleSort = (columna) => {
    setSortConfig((prev) => {
      if (prev.column === columna) {
        return { column: columna, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { column: columna, direction: 'asc' }
    })
  }

  const categoriasOrdenadas = [...categorias].sort((a, b) => {
    if (!sortConfig.column) return 0
    const av = a[sortConfig.column]
    const bv = b[sortConfig.column]
    if (typeof av === 'number' && typeof bv === 'number') {
      return sortConfig.direction === 'asc' ? av - bv : bv - av
    }
    const aStr = String(av ?? '').toLowerCase()
    const bStr = String(bv ?? '').toLowerCase()
    if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1
    if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1
    return 0
  })

  return (
    <TableContainer sx={{ width: '100%' }}>
      <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse' }}>
        <TableHead>
          <TableRow>
            {COLUMNAS.map((columna) => (
              <TableCell
                key={columna.titulo}
                sx={HEADER_SX}
                style={{ width: columna.ancho }}
                scope="col"
                aria-sort={columna.columna ? direccionAriaSort(sortConfig, columna.columna) : undefined}
              >
                {columna.columna ? (
                  <SortableHeader
                    nombre={columna.titulo}
                    columna={columna.columna}
                    sortConfig={sortConfig}
                    onSort={handleSort}
                  />
                ) : (
                  <HeaderLabel>{columna.titulo}</HeaderLabel>
                )}
              </TableCell>
            ))}
            <TableCell sx={{ ...HEADER_SX, textAlign: 'right' }} style={{ width: 140 }} scope="col" />
          </TableRow>
        </TableHead>
        <TableBody>
          {estaVacio && !hayCategorias ? (
            <TableRow>
              <TableCell colSpan={6} sx={EMPTY_STATE_SX}>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
                  Aún no hay categorías
                </Typography>
                {onCrear && (
                  <Button size="small" variant="primary" onClick={onCrear}>
                    Crear categoría
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ) : estaVacio ? (
            <TableRow>
              <TableCell colSpan={6} sx={EMPTY_STATE_SX}>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
                  No se encontraron categorías
                </Typography>
                <Button size="small" variant="ghost" onClick={onLimpiarFiltros}>
                  Limpiar filtros
                </Button>
              </TableCell>
            </TableRow>
          ) : (
            categoriasOrdenadas.map((categoria, index) => (
              <FilaCategoria
                key={categoria.id}
                categoria={categoria}
                index={index}
                onCambiarEstado={onCambiarEstado}
                onEditar={onEditar}
                onEliminar={onEliminar}
              />
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}