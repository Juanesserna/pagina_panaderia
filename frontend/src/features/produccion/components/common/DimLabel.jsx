import { Typography } from '@mui/material'

// Etiqueta de los modales de detalle (no forma parte del panel de filtros).
export default function DimLabel({ children, sx }) {
  return (
    <Typography variant="overline" component="div" sx={sx}>
      {children}
    </Typography>
  )
}
