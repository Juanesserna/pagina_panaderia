import { Alert, Box, Stack, Typography } from '@mui/material'
import { Button, Input, Modal } from '@shared/ui'
import FilterLabel from '@features/produccion/components/common/FilterLabel'

// `eliminacion` es el objeto que devuelve useEliminarOrden.
export default function EliminarOrdenModal({ eliminacion }) {
  const { ordenId, password, setPassword, procesando, error, cerrar, confirmar } = eliminacion
  if (!ordenId) return null

  return (
    <Modal open onClose={cerrar} title="Eliminar orden" size="sm" showDivider>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
        <Typography variant="body2">
          ¿Seguro que deseas eliminar la orden <b>{ordenId}</b>? Esta acción no se puede deshacer.
        </Typography>
        <Box>
          <FilterLabel>Contraseña de administrador</FilterLabel>
          <Input
            type="password"
            placeholder="Ingrese su contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={procesando}
          />
        </Box>
        {error && <Alert severity="error">No se pudo eliminar la orden: {error.replace(/\.$/, '')}. La orden se conserva.</Alert>}
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" size="sm" disabled={procesando} onClick={cerrar}>
            Cancelar
          </Button>
          <Button variant="danger" size="sm" disabled={procesando} onClick={confirmar}>
            Eliminar
          </Button>
        </Stack>
      </Box>
    </Modal>
  )
}
