import { Box, Stack, Typography } from '@mui/material'
import { IconUpload } from '@tabler/icons-react'
import { Button, ImageWithFallback } from '@shared/ui'
import { formatearMoneda } from '@shared/utils/moneda'

// abono.urlComprobante llega null mientras se pide el detalle (el enlace vence a los pocos minutos).
export default function PagoSlotPedido({ slot, cantidadPagos, montoPorPago, abono, bloqueado, onSubir }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.25,
        minWidth: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        p: 1.75,
        bgcolor: 'background.paper',
      }}
    >
      <Stack sx={{ justifyContent: 'space-between', alignItems: 'center' }} direction="row">
        <Typography variant="subtitle2">
          Abono {slot} ({Math.round(100 / cantidadPagos)}%)
        </Typography>
        <Typography variant="subtitle2" sx={{ color: 'primary.main', fontWeight: 700 }}>
          {formatearMoneda(montoPorPago)}
        </Typography>
      </Stack>

      {abono ? (
        <>
          {abono.urlComprobante ? (
            <Box
              onClick={() => window.open(abono.urlComprobante, '_blank', 'noopener')}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                overflow: 'hidden',
                cursor: 'pointer',
                transition: 'opacity 0.2s',
                '&:hover': { opacity: 0.9 },
              }}
            >
              <ImageWithFallback
                src={abono.urlComprobante}
                alt={`Comprobante del abono ${slot}`}
                style={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }}
              />
            </Box>
          ) : (
            <Box sx={{ height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>Cargando imagen…</Typography>
            </Box>
          )}
          <Stack sx={{ justifyContent: 'space-between', alignItems: 'center' }} direction="row">
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {abono.fecha}
            </Typography>
            {onSubir && (
              <Button variant="ghost" size="sm" leftIcon={<IconUpload size={12} />} disabled={bloqueado} onClick={() => onSubir(slot)}>
                Reemplazar comprobante
              </Button>
            )}
          </Stack>
        </>
      ) : (
        onSubir ? (
          <Button variant="secondary" fullWidth leftIcon={<IconUpload size={16} />} disabled={bloqueado} onClick={() => onSubir(slot)}>
            Cargar comprobante
          </Button>
        ) : (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Sin comprobante
          </Typography>
        )
      )}
    </Box>
  )
}

