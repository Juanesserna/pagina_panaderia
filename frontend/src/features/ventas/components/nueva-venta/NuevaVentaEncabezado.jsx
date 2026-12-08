import { Box } from '@mui/material'
import { Input, Select } from '@shared/ui'
import { metodoOptions } from '../../constants/ventas.constants'
import FilterLabel from '../FilterLabel'
import BuscadorCliente from './BuscadorCliente'

// Parte superior: ID, fecha, cliente (búsqueda en el backend) y método de pago.
// `buscador` es lo que devuelve useBuscadorCliente().
export default function NuevaVentaEncabezado({ fecha, hora, buscador, metodo, onMetodoChange }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '0.8fr 1.3fr 1.8fr 1.2fr' },
        gap: 2,
        alignItems: 'end',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>ID de venta</FilterLabel>
        <Input value="Automático" onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Fecha</FilterLabel>
        <Input value={`${fecha} · ${hora}`} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>NIT/Cédula</FilterLabel>
        <BuscadorCliente buscador={buscador} placeholder="Sin cliente: NN · Buscar por cédula o nombre…" />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Método de pago</FilterLabel>
        <Select options={metodoOptions} value={metodo} onChange={(e) => onMetodoChange(e.target.value)} />
      </Box>
    </Box>
  )
}
