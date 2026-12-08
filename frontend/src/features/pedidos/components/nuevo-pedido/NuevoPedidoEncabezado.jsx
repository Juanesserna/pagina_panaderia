import { Box, Checkbox, FormControlLabel, Typography } from '@mui/material'
import { Input, Select } from '@shared/ui'
import BuscadorCliente from '@features/ventas/components/nueva-venta/BuscadorCliente'
import { metodoOptions } from '../../constants/pedidos.constants'
import FilterLabel from '../FilterLabel'

// Parte superior: ID, fecha, cliente (obligatorio, búsqueda en el backend), método de pago y entrega.
// `buscador` es lo que devuelve useBuscadorCliente().
export default function NuevoPedidoEncabezado({
  fecha,
  hora,
  buscador,
  metodo,
  onMetodoChange,
  pagoDividido,
  onPagoDivididoChange,
  fechaEntrega,
  onFechaEntregaChange,
  horaEntrega,
  onHoraEntregaChange,
  errorEntrega,
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '0.8fr 1.2fr 1.8fr 1fr' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>ID de pedido</FilterLabel>
        <Input value="Automático" onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Fecha</FilterLabel>
        <Input value={`${fecha} · ${hora}`} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>NIT / Cédula</FilterLabel>
        <BuscadorCliente buscador={buscador} placeholder="Buscar cliente por cédula o nombre…" />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Método de pago</FilterLabel>
        <Select options={metodoOptions} value={metodo} onChange={(e) => onMetodoChange(e.target.value)} />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Fecha de entrega</FilterLabel>
        <Input type="date" value={fechaEntrega} onChange={(e) => onFechaEntregaChange(e.target.value)} />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Hora de entrega</FilterLabel>
        <Input type="time" value={horaEntrega} onChange={(e) => onHoraEntregaChange(e.target.value)} />
        {errorEntrega && (
          <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'error.main' }}>
            {errorEntrega}
          </Typography>
        )}
      </Box>

      <Box sx={{ minWidth: 0, alignSelf: 'center' }}>
        <FormControlLabel
          control={<Checkbox size="small" checked={pagoDividido} onChange={(e) => onPagoDivididoChange(e.target.checked)} />}
          label={<Typography variant="body2" sx={{ color: 'text.primary' }}>Pago dividido (2 pagos de 50%)</Typography>}
          sx={{ m: 0 }}
        />
      </Box>
    </Box>
  )
}
