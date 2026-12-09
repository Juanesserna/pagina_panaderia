import { IconButton, Stack } from '@mui/material'
import { IconPencil, IconTrash } from '@tabler/icons-react'

const BOTON_SX = { color: 'text.secondary', width: 28, height: 28 }

export default function AccionesCategoria({ categoria, onEditar, onEliminar }) {
  return (
    <Stack sx={{ alignItems: 'center', justifyContent: 'flex-end' }} direction="row" spacing={0.25}>
      {onEditar && (
        <IconButton size="small" onClick={() => onEditar(categoria.id)} sx={BOTON_SX} title="Editar" aria-label={`Editar ${categoria.nombre}`}>
          <IconPencil size={15} />
        </IconButton>
      )}
      {onEliminar && (
        <IconButton
          size="small"
          onClick={() => onEliminar(categoria.id)}
          sx={{ ...BOTON_SX, color: 'error.main' }}
          title="Eliminar"
          aria-label={`Eliminar ${categoria.nombre}`}
        >
          <IconTrash size={15} />
        </IconButton>
      )}
    </Stack>
  )
}