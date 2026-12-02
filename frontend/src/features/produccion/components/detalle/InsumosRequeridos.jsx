import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import { formatCantidadInsumo } from '@features/produccion/utils/produccionHelpers'
import DimLabel from '@features/produccion/components/common/DimLabel'

// Total consolidado de insumos de la orden. Arranca colapsado cada vez que se abre el detalle.
export default function InsumosRequeridos({ insumos }) {
  const [abierto, setAbierto] = useState(false)
  if (insumos.length === 0) return null

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        component="button"
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderRadius: 1.5,
          px: 1.5,
          py: 1.25,
          bgcolor: 'background.alt',
          border: '1px solid',
          borderColor: 'divider',
          color: 'text.secondary',
          cursor: 'pointer',
          '&:hover': { opacity: 0.9 },
        }}
      >
        <DimLabel>Insumos requeridos ({insumos.length})</DimLabel>
        {abierto ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
      </Box>
      {abierto && (
        <Box sx={{ display: 'flex', flexDirection: 'column', borderRadius: 1.5, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
          {insumos.map((insumo, idx) => (
            <Box
              key={insumo.nombre}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 1.5,
                py: 1,
                bgcolor: 'background.alt',
                borderTop: idx > 0 ? '1px solid' : 'none',
                borderColor: 'divider',
              }}
            >
              <Typography variant="body2">
                {insumo.nombre}
              </Typography>
              <Typography variant="body2">
                {formatCantidadInsumo(insumo.cantidad)} {insumo.unidad}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
