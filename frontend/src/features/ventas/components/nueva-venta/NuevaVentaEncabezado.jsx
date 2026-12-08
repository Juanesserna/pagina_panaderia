import { Autocomplete, Box, InputAdornment, TextField } from '@mui/material'
import { IconSearch } from '@tabler/icons-react'
import { Input, Select } from '@shared/ui'
import { metodoOptions } from '../../constants/ventas.constants'
import { etiquetaDeCliente } from '../../utils/ventasHelpers'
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

// Opción extra al final de la lista para registrar a un cliente que no aparece
const OPCION_CREAR = { crear: true }

const etiquetaCliente = (c) => (c.crear ? '' : etiquetaDeCliente(c))

// Parte superior: ID, fecha, cliente (búsqueda en el backend) y método de pago
export default function NuevaVentaEncabezado({
  fecha,
  hora,
  clientes,
  cliente,
  textoCliente,
  onClienteChange,
  onClienteInputChange,
  onCrearCliente,
  metodo,
  onMetodoChange,
}) {
  const opciones = [...clientes, OPCION_CREAR]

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
        <Autocomplete
          size="small"
          options={opciones}
          // La lista ya llega filtrada por el backend
          filterOptions={(x) => x}
          getOptionLabel={etiquetaCliente}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          getOptionKey={(c) => (c.crear ? 'crear' : c.id)}
          renderOption={(props, c) => {
            const { key, ...resto } = props
            return (
              <li key={key} {...resto}>
                {c.crear ? `+ Crear cliente${textoCliente.trim() ? ` «${textoCliente.trim()}»` : ''}` : etiquetaCliente(c)}
              </li>
            )
          }}
          value={cliente}
          // Texto controlado: sin esto MUI lo borra en cada render mientras no hay cliente elegido
          inputValue={textoCliente}
          onChange={(_, value) => (value?.crear ? onCrearCliente(textoCliente) : onClienteChange(value))}
          onInputChange={(_, value, motivo) => onClienteInputChange(value, motivo)}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Sin cliente: NN · Buscar por cédula o nombre…"
              sx={autocompleteSx}
              // MUI 9 pasa el input en params.slotProps: hay que conservarlo (si no, el Autocomplete no encuentra el campo)
              slotProps={{
                ...params.slotProps,
                input: {
                  ...params.slotProps?.input,
                  startAdornment: (
                    <InputAdornment position="start" sx={{ pl: 1, color: 'text.secondary' }}>
                      <IconSearch size={18} />
                    </InputAdornment>
                  ),
                },
              }}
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
