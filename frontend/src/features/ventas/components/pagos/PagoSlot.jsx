import { Box, Stack, Typography } from '@mui/material'
import { IconUpload } from '@tabler/icons-react'
import { Button, ImageWithFallback } from '@shared/ui'
import { formatearMoneda } from '@shared/utils/moneda'

// Un comprobante de pago (porcentaje + monto) con su imagen o botón para subirla.
// abono.urlComprobante llega null mientras se pide el detalle (el enlace vence a los pocos minutos).
export default function PagoSlot({ slot, cantidadPagos, montoPorPago, abono, bloqueado, onSubir }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        minWidth: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1.5,
        p: 1.25,
      }}
    >
      <Typography variant="body2">{100 / cantidadPagos}% · {formatearMoneda(montoPorPago)}</Typography>

      {abono ? (
        <>
          {abono.urlComprobante ? (
            <Box
              onClick={() => window.open(abono.urlComprobante, '_blank', 'noopener')}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', cursor: 'pointer' }}
            >
              <ImageWithFallback
                src={abono.urlComprobante}
                alt={`Comprobante del pago ${slot}`}
                style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }}
              />
            </Box>
          ) : (
            <Box sx={{ height: 130, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Cargando imagen…</Typography>
            </Box>
          )}
          <Stack sx={{ justifyContent: 'space-between', alignItems: 'center' }} direction="row">
            <Typography variant="caption" sx={{ color: 'text.dim' }}>{abono.fecha}</Typography>
            <Button variant="ghost" size="sm" leftIcon={<IconUpload size={12} />} disabled={bloqueado} onClick={() => onSubir(slot)}>
              Reemplazar
            </Button>
          </Stack>
        </>
      ) : (
        <Button variant="secondary" fullWidth leftIcon={<IconUpload size={16} />} disabled={bloqueado} onClick={() => onSubir(slot)}>
          Subir comprobante
        </Button>
      )}
    </Box>
  )
}
