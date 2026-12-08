import { Alert, Box, Stack, Typography } from '@mui/material'
import { IconArrowRight } from '@tabler/icons-react'
import { Button, Input, Modal, Select, StatusBadge } from '@shared/ui'
import { estadoProductoOptions, estadoVariant } from '@features/produccion/constants/produccion.constants'
import {
  cap,
  estadoOrdenTrasCambio,
  opcionesEstadoParaProducto,
  textoMerma,
} from '@features/produccion/utils/produccionHelpers'
import FilterLabel from '@features/produccion/components/common/FilterLabel'

function SeleccionEstado({ cambio }) {
  const { item, estadoNuevo, setEstadoNuevo, cantidadProducida, setCantidadProducida, pideCantidad, puedeContinuar, cerrar, continuar } =
    cambio

  return (
    <>
      <Typography variant="body2">
        <b>{item.nombre}</b> · Solicitada: {item.cantidadSolicitada} {item.unidadMedida}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <FilterLabel>Estado del producto</FilterLabel>
        <Select
          options={opcionesEstadoParaProducto(item, estadoProductoOptions)}
          value={estadoNuevo}
          onChange={(e) => setEstadoNuevo(e.target.value)}
        />
      </Box>
      {pideCantidad && (
        <Box>
          <FilterLabel>Cantidad producida ({item.unidadMedida})</FilterLabel>
          <Input
            type="number"
            min={0}
            placeholder="Cantidad realmente obtenida"
            value={cantidadProducida}
            onChange={(e) => setCantidadProducida(e.target.value)}
          />
          {cantidadProducida !== '' && !puedeContinuar && (
            <Typography variant="caption" sx={{ color: 'error.main' }}>
              Ingresa un número entero igual o mayor a 0.
            </Typography>
          )}
        </Box>
      )}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" onClick={cerrar}>
          Cancelar
        </Button>
        <Button variant="primary" size="sm" disabled={!puedeContinuar} onClick={continuar}>
          Continuar
        </Button>
      </Stack>
    </>
  )
}

function ConfirmacionEstado({ cambio }) {
  const { orden, item, estadoActual, estadoNuevo, cantidadProducida, pideCantidad, password, setPassword, procesando, error, regresar, confirmar } =
    cambio
  const producida = pideCantidad ? Number(cantidadProducida) : null
  const estadoOrden = item ? estadoOrdenTrasCambio(orden, item.nombre, estadoNuevo, producida) : estadoNuevo

  return (
    <>
      <Typography variant="body2">
        {item ? `¿Confirmas el cambio de estado de ${item.nombre} en la orden ` : '¿Confirmas que deseas cancelar la orden '}
        <b>{orden.id}</b>?
      </Typography>

      <Stack
        direction="row"
        spacing={2}
        sx={{ alignItems: 'center', justifyContent: 'center', p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', bgcolor: 'background.alt' }}
      >
        <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
          <FilterLabel>Estado actual</FilterLabel>
          <StatusBadge variant={estadoVariant[estadoActual]} dot>
            {cap(estadoActual)}
          </StatusBadge>
        </Stack>
        <IconArrowRight size={16} />
        <Stack spacing={0.5} sx={{ alignItems: 'center' }}>
          <FilterLabel>Nuevo estado</FilterLabel>
          <StatusBadge variant={estadoVariant[estadoNuevo]} dot>
            {cap(estadoNuevo)}
          </StatusBadge>
        </Stack>
      </Stack>

      {pideCantidad && (
        <Typography variant="body2">
          Solicitada: {item.cantidadSolicitada} {item.unidadMedida} · Producida: {producida} {item.unidadMedida} ·{' '}
          {textoMerma({ ...item, cantidadProducida: producida })}
        </Typography>
      )}
      {pideCantidad && (
        <Alert severity="warning">El producto quedará completado y ya no se podrá modificar.</Alert>
      )}
      {!item && <Alert severity="warning">Es un estado final: la orden ya no se podrá modificar.</Alert>}
      {item && estadoOrden !== orden.estado && (
        <Alert severity="info">
          La orden pasará de "{orden.estado}" a "{estadoOrden}".
        </Alert>
      )}
      {!item && (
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
      )}
      {error && (
        <Alert severity="error">
          No se pudo cambiar el estado: {error.replace(/\.$/, '')}. Se conserva el estado "{estadoActual}".
        </Alert>
      )}

      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" disabled={procesando} onClick={regresar}>
          Regresar
        </Button>
        <Button variant={item ? 'primary' : 'danger'} size="sm" disabled={procesando} onClick={confirmar}>
          {item ? 'Confirmar cambio' : 'Cancelar orden'}
        </Button>
      </Stack>
    </>
  )
}

// `cambio` es el objeto que devuelve useCambioEstado.
export default function CambiarEstadoModal({ cambio }) {
  if (!cambio.orden) return null

  return (
    <Modal
      open
      onClose={cambio.cerrar}
      title={`${cambio.item ? 'Cambiar estado' : 'Cancelar orden'} ${cambio.orden.id}`}
      size="sm"
      showDivider
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
        {cambio.confirmando ? <ConfirmacionEstado cambio={cambio} /> : <SeleccionEstado cambio={cambio} />}
      </Box>
    </Modal>
  )
}
