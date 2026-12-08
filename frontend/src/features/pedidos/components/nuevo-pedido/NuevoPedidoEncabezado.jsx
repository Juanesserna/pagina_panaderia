import { Autocomplete, Box, Checkbox, FormControlLabel, InputAdornment, TextField, Typography } from '@mui/material'
import { IconSearch } from '@tabler/icons-react'
import { Input, Select } from '@shared/ui'
import { metodoOptions } from '../../constants/pedidos.constants'
import FilterLabel from '../FilterLabel'

const autocompleteSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: 'background.alt',
    '& fieldset': { borderColor: 'divider' },
    '&:hover fieldset': { borderColor: 'primary.main' },
    '&.Mui-focused fieldset': { borderColor: 'primary.main' },
  },
}

export default function NuevoPedidoEncabezado({
  id,
  fecha,
  hora,
  clientes,
  cliente,
  onClienteChange,
  onClienteInputChange,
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
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '0.8fr 1.2fr 1.5fr 1fr' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>ID de pedido</FilterLabel>
        <Input value={id} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Fecha</FilterLabel>
        <Input value={`${fecha} · ${hora}`} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>NIT / Cédula</FilterLabel>
        <Autocomplete
          size="small"
          options={clientes}
          getOptionLabel={(c) => `${c.nit} — ${c.nombre}`}
          value={cliente}
          onChange={(_, value) => onClienteChange(value)}
          onInputChange={(_, value) => onClienteInputChange(value)}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Buscar cliente…"
              sx={autocompleteSx}
              slotProps={{ input: {
                ...(params.InputProps || {}),
                startAdornment: (
                  <InputAdornment position="start" sx={{ pl: 1, color: 'text.secondary' }}>
                    <IconSearch size={18} />
                  </InputAdornment>
                ),
              } }}
            />
          )}
        />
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
