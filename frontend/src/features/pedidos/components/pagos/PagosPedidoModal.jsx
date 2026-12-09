import { Alert, Box, Stack, Typography } from '@mui/material'
import { Button, Modal } from '@shared/ui'
import { formatearMoneda } from '@shared/utils/moneda'
import { motivoBloqueoPago, obtenerNombreCliente } from '../../utils/pedidosHelpers'
import FilterLabel from '../FilterLabel'
import PagoSlotPedido from './PagoSlotPedido'

// puedeRegistrar: permiso "Registrar abonos"; sin él, los abonos solo se consultan
export default function PagosPedidoModal({ pagos, puedeRegistrar }) {
  const {
    abierto,
    pedido,
    cerrar,
    inputRef,
    handleImagenSeleccionada,
    solicitarComprobante,
    comprobanteDeSlot,
    cantidadPagos,
    slots,
    subiendo,
    montoPorPago,
    totalPedido,
    totalPagado,
    diferenciaPorPagar,
  } = pagos

  return (
    <Modal open={abierto} onClose={cerrar} title="Comprobantes y abonos del pedido" size="md" showDivider>
      {pedido && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
          <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleImagenSeleccionada} />

          <Typography variant="body2">
            Pedido <b>{pedido.id}</b> · {obtenerNombreCliente(pedido)}
          </Typography>

          {/* Tarea 5: Resumen financiero dinámico */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 2,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1.5,
              p: 1.75,
              bgcolor: 'background.alt',
            }}
          >
            <Box>
              <FilterLabel>Total pedido</FilterLabel>
              <Typography variant="subtitle1">{formatearMoneda(totalPedido)}</Typography>
            </Box>
            <Box>
              <FilterLabel>Total pagado</FilterLabel>
              <Typography variant="subtitle1" sx={{ color: totalPagado > 0 ? 'success.main' : 'text.primary' }}>
                {formatearMoneda(totalPagado)}
              </Typography>
            </Box>
            <Box>
              <FilterLabel>Diferencia por pagar</FilterLabel>
              <Typography
                variant="subtitle1"
                sx={{ color: diferenciaPorPagar <= 0 ? 'success.main' : 'warning.main' }}
              >
                {formatearMoneda(diferenciaPorPagar)}
              </Typography>
            </Box>
          </Box>

          {pedido.estado !== 'anulado' && (
            <Alert severity={motivoBloqueoPago(pedido) ? 'warning' : 'success'}>
              {motivoBloqueoPago(pedido) ?? 'El pago mínimo está cubierto: se puede iniciar la producción y entregar'}.
            </Alert>
          )}

          <FilterLabel>Comprobantes de pago</FilterLabel>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: cantidadPagos === 2 ? '1fr 1fr' : '1fr' },
              gap: 2,
            }}
          >
            {slots.map((slot) => (
              <PagoSlotPedido
                key={slot}
                slot={slot}
                cantidadPagos={cantidadPagos}
                montoPorPago={montoPorPago}
                abono={comprobanteDeSlot(slot)}
                bloqueado={pedido.estado === 'anulado' || subiendo || (slot === 2 && !comprobanteDeSlot(1))}
                onSubir={puedeRegistrar ? solicitarComprobante : undefined}
              />
            ))}
          </Box>

          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', pt: 1 }}>
            <Button variant="secondary" size="sm" onClick={cerrar}>
              Cerrar
            </Button>
          </Stack>
        </Box>
      )}
    </Modal>
  )
}

