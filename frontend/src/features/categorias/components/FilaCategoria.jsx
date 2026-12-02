import { Box, TableCell, TableRow, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import EstadoCategoria from './EstadoCategoria'
import TipoBadge from './TipoBadge'
import AccionesCategoria from './AccionesCategoria'
import { CELL_SX } from './comunes/tablaEstilos'

export default function FilaCategoria({ categoria, index, onCambiarEstado, onEditar, onEliminar }) {
  return (
    <TableRow
      sx={{
        backgroundColor: (theme) =>
          index % 2 === 1 ? alpha(theme.palette.text.primary, 0.03) : 'transparent',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <TableCell sx={CELL_SX}>
        <Typography variant="body1" color="text.primary">
          {categoria.id}
        </Typography>
      </TableCell>
      <TableCell sx={CELL_SX}>
        <Box sx={{ width: 48, height: 48, borderRadius: 1, overflow: 'hidden', flexShrink: 0, border: '1px solid', borderColor: 'divider' }}>
          {categoria.urlImagen ? (
            <Box
              component="img"
              src={categoria.urlImagen}
              alt={`Imagen de ${categoria.nombre}`}
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Box sx={{ width: '100%', height: '100%', bgcolor: 'background.alt', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                {categoria.nombre.charAt(0)}
              </Typography>
            </Box>
          )}
        </Box>
      </TableCell>
      <TableCell sx={CELL_SX}>
        <Typography variant="subtitle1" component="span">
          {categoria.nombre}
        </Typography>
      </TableCell>
      <TableCell sx={CELL_SX}>
        <TipoBadge
          tipo={categoria.tipo}
          productosCount={categoria.productosCount}
          insumosCount={categoria.insumosCount}
        />
      </TableCell>
      <TableCell sx={CELL_SX}>
        <EstadoCategoria categoria={categoria} onCambiarEstado={onCambiarEstado} />
      </TableCell>
      <TableCell sx={{ ...CELL_SX, textAlign: 'right' }}>
        <AccionesCategoria categoria={categoria} onEditar={onEditar} onEliminar={onEliminar} />
      </TableCell>
    </TableRow>
  )
}
