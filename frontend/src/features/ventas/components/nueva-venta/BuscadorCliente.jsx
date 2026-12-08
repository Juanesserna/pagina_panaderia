import { Autocomplete, InputAdornment, TextField } from '@mui/material'
import { IconSearch } from '@tabler/icons-react'
import { etiquetaDeCliente } from '../../utils/ventasHelpers'
import NuevoClienteModal from './NuevoClienteModal'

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

const etiqueta = (c) => (c.crear ? '' : etiquetaDeCliente(c))

// Buscador de clientes con "+ Crear cliente". `buscador` es lo que devuelve useBuscadorCliente().
export default function BuscadorCliente({ buscador: b, placeholder }) {
  const texto = b.textoCliente.trim()

  return (
    <>
      <Autocomplete
        size="small"
        options={[...b.clientes, OPCION_CREAR]}
        // La lista ya llega filtrada por el backend
        filterOptions={(x) => x}
        getOptionLabel={etiqueta}
        isOptionEqualToValue={(a, c) => a.id === c.id}
        getOptionKey={(c) => (c.crear ? 'crear' : c.id)}
        renderOption={(props, c) => {
          const { key, ...resto } = props
          return (
            <li key={key} {...resto}>
              {c.crear ? `+ Crear cliente${texto ? ` «${texto}»` : ''}` : etiqueta(c)}
            </li>
          )
        }}
        value={b.cliente}
        // Texto controlado: sin esto MUI lo borra en cada render mientras no hay cliente elegido
        inputValue={b.textoCliente}
        onChange={(_, value) => (value?.crear ? b.abrirNuevoCliente(b.textoCliente) : b.setCliente(value))}
        onInputChange={(_, value, motivo) => b.onClienteInputChange(value, motivo)}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder}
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

      <NuevoClienteModal
        datos={b.nuevoCliente}
        onCambiar={b.cambiarNuevoCliente}
        onCancelar={b.cancelarNuevoCliente}
        onGuardar={b.guardarNuevoCliente}
      />
    </>
  )
}
