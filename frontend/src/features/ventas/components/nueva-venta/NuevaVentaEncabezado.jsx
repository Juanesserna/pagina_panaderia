import { Autocomplete, Box, InputAdornment, TextField } from '@mui/material'
import { IconSearch } from '@tabler/icons-react'
import { Input, Select } from '@shared/ui'
import { metodoOptions } from '../../constants/ventas.constants'
import FilterLabel from '../FilterLabel'

// Estilo de los campos de MUI que no son de @shared/ui (Autocomplete): mismos tokens que <Input>.
const autocompleteSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: 'background.alt',
    '& fieldset': { borderColor: 'divider' },
    '&:hover fieldset': { borderColor: 'primary.main' },
    '&.Mui-focused fieldset': { borderColor: 'primary.main' },
  },
}

// Parte superior: ID, fecha, NIT/Cédula y método de pago
export default function NuevaVentaEncabezado({
  id,
  fecha,
  hora,
  clientes,
  cliente,
  onClienteChange,
  onClienteInputChange,
  metodo,
  onMetodoChange,
}) {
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
        <Input value={id} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>Fecha</FilterLabel>
        <Input value={`${fecha} · ${hora}`} onChange={() => {}} disabled />
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <FilterLabel>NIT/Cédula</FilterLabel>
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
              placeholder="Buscar por NIT o nombre…"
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
    </Box>
  )
}
