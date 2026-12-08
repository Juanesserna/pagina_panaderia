import { Stack } from '@mui/material'
import { Button } from '@shared/ui'
import CamposCategoria from './CamposCategoria'

export default function FormularioCategoria({ valores, onCambio, onSubmit, onCancelar, textoGuardar, esValido, guardando, errorUrl, errorDuplicado, onTocarUrl }) {
  return (
    <form onSubmit={onSubmit}>
      <Stack spacing={3}>
        <CamposCategoria valores={valores} onCambio={onCambio} errorUrl={errorUrl} errorDuplicado={errorDuplicado} onTocarUrl={onTocarUrl} />
        <Stack sx={{ justifyContent: 'flex-end' }} direction="row" spacing={1}>
          <Button variant="secondary" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={!esValido}>
            {guardando ? 'Guardando...' : textoGuardar}
          </Button>
        </Stack>
      </Stack>
    </form>
  )
}