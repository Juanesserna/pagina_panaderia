import { Box, IconButton, Typography } from '@mui/material'
import { IconMinus, IconPlus, IconX } from '@tabler/icons-react'
import { Button } from '@shared/ui'
import FilterLabel from '../FilterLabel'
import { formatearMoneda } from '@shared/utils/moneda'

// Resumen de la venta: único lugar donde se modifica la cantidad.
export default function ResumenVenta({
  items, total, puedeRegistrar, guardando, onCantidad, onQuitar, onRegistrar, textoBoton = 'Registrar venta',
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, minWidth: 0, width: '100%' }}>
      <FilterLabel>Resumen</FilterLabel>
      <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, minHeight: 220, maxHeight: 440, overflowY: 'auto', flexGrow: 1 }}>
        {items.length === 0 ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 5 }}>
            <Typography variant="body1" sx={{ color: 'text.secondary' }}>
              Sin productos agregados
            </Typography>
          </Box>
        ) : (
          items.map((item, idx) => (
            <Box key={item.idProducto} sx={{ px: 1.25, py: 0.875, borderTop: idx > 0 ? '1px solid' : 'none', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: 'action.hover', borderRadius: 0.7, mr: 1, border: '1px solid', borderColor: 'divider' }}>
                  <IconButton size="small" onClick={() => onCantidad(item.idProducto, item.cantidad - 1)}><IconMinus size={11} /></IconButton>
                  <Typography variant="body1" sx={{ width: 22, textAlign: 'center' }}>{item.cantidad}</Typography>
                  <IconButton size="small" onClick={() => onCantidad(item.idProducto, item.cantidad + 1)}><IconPlus size={11} /></IconButton>
                </Box>
                <Typography variant="body1" sx={{ flex: 1 }}>{item.nombre}</Typography>
                <Typography variant="body2" sx={{ mx: 1 }}>{formatearMoneda(item.cantidad * item.precio)}</Typography>
                <IconButton size="small" sx={{ color: 'error.main' }} onClick={() => onQuitar(item.idProducto)}><IconX size={13} /></IconButton>
              </Box>
            </Box>
          ))
        )}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', pt: 2, mt: 'auto' }}>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>Total a pagar</Typography>
        <Typography variant="h6">{formatearMoneda(total)}</Typography>
      </Box>

      <Button variant="primary" size="sm" fullWidth disabled={!puedeRegistrar} onClick={onRegistrar}>
        {guardando ? 'Registrando…' : textoBoton}
      </Button>
    </Box>
  )
}
