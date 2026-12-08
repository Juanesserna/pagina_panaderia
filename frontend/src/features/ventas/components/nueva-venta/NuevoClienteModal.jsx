import { Box, Stack, Typography } from '@mui/material'
import { Button, Input, Modal, Select } from '@shared/ui'
import FilterLabel from '../FilterLabel'

const tiposDocumento = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'TI', label: 'Tarjeta de identidad' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'NIT', label: 'NIT' },
  { value: 'PAS', label: 'Pasaporte' },
  { value: 'PPT', label: 'Permiso de protección temporal' },
]

// Registro rápido de un cliente desde la venta: solo nombre y documento (el resto llega con el módulo Clientes).
// `datos`: { nombre, tipoDocumento, numeroDocumento, error, guardando } o null si está cerrado.
export default function NuevoClienteModal({ datos, onCambiar, onCancelar, onGuardar }) {
  const completo = Boolean(datos?.nombre.trim() && datos?.numeroDocumento.trim())

  return (
    <Modal open={Boolean(datos)} onClose={onCancelar} title="Nuevo cliente" size="md" showDivider>
      {datos && (
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault()
            if (completo) onGuardar()
          }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, mt: 1 }}
        >
          <Box>
            <FilterLabel>Nombre completo</FilterLabel>
            <Input value={datos.nombre} placeholder="Ej: Ana María Gómez" onChange={(e) => onCambiar('nombre', e.target.value)} />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <Box>
              <FilterLabel>Tipo de documento</FilterLabel>
              <Select options={tiposDocumento} value={datos.tipoDocumento} onChange={(e) => onCambiar('tipoDocumento', e.target.value)} />
            </Box>
            <Box>
              <FilterLabel>Número</FilterLabel>
              <Input value={datos.numeroDocumento} placeholder="Ej: 1085822412" onChange={(e) => onCambiar('numeroDocumento', e.target.value)} />
            </Box>
          </Box>

          {datos.error && (
            <Typography variant="body2" sx={{ color: 'error.main' }}>
              {datos.error}
            </Typography>
          )}

          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', pt: 1 }}>
            <Button variant="secondary" size="sm" onClick={onCancelar}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={!completo || datos.guardando}>
              {datos.guardando ? 'Guardando…' : 'Crear cliente'}
            </Button>
          </Stack>
        </Box>
      )}
    </Modal>
  )
}
