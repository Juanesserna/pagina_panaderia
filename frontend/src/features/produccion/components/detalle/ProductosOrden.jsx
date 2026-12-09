import { useState } from 'react'
import { Box, Collapse, IconButton, Typography } from '@mui/material'
import { IconChevronDown, IconChevronUp, IconToggleRight } from '@tabler/icons-react'
import { StatusBadge } from '@shared/ui'
import { estadoVariant } from '@features/produccion/constants/produccion.constants'
import { calcularFichaProducto, cantidadConUnidad, cap, esEstadoFinal, textoMerma } from '@features/produccion/utils/produccionHelpers'
import DimLabel from '@features/produccion/components/common/DimLabel'

const columnasFicha = { display: 'grid', gridTemplateColumns: '1fr 96px 96px', gap: 1, alignItems: 'center' }

function FichaTecnica({ ficha, cantidad, unidadMedida }) {
  if (ficha.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Este producto no tiene ficha técnica registrada.
      </Typography>
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={columnasFicha}>
        <DimLabel>Ingrediente</DimLabel>
        <DimLabel sx={{ textAlign: 'right' }}>Por 1 {unidadMedida}</DimLabel>
        <DimLabel sx={{ textAlign: 'right' }}>Total ({cantidad} {unidadMedida})</DimLabel>
      </Box>
      {ficha.map((insumo) => (
        <Box key={insumo.nombre} sx={columnasFicha}>
          <Typography variant="body2">
            {insumo.nombre}
          </Typography>
          <Typography variant="body2" sx={{ textAlign: 'right' }}>
            {cantidadConUnidad(insumo.porUnidad, insumo.unidad)}
          </Typography>
          <Typography variant="subtitle2" sx={{ textAlign: 'right' }}>
            {cantidadConUnidad(insumo.total, insumo.unidad)}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

// Productos de la orden con su estado y cantidades; cada uno despliega su ficha técnica.
export default function ProductosOrden({ orden, recetas, onCambiarEstado }) {
  const [abierto, setAbierto] = useState(null)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', borderRadius: 1.5, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
      {orden.items.map((item, idx) => {
        const desplegado = abierto === item.nombre
        const bloqueado = esEstadoFinal(orden.estado) || item.estadoActual === 'completado'
        return (
          <Box key={item.nombre} sx={{ borderTop: idx > 0 ? '1px solid' : 'none', borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, bgcolor: 'background.alt' }}>
              <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Typography variant="subtitle2">
                  {item.nombre}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Solicitada: {item.cantidadSolicitada} {item.unidadMedida} · Producida:{' '}
                  {item.cantidadProducida === null ? 'por definir' : `${item.cantidadProducida} ${item.unidadMedida}`}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {textoMerma(item)}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.25 }}>
                <StatusBadge variant={estadoVariant[item.estadoActual]} dot>
                  {cap(item.estadoActual)}
                </StatusBadge>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {item.fechaEstado}
                </Typography>
              </Box>
              {onCambiarEstado && (
                <IconButton
                  size="small"
                  disabled={bloqueado}
                  aria-label={`Cambiar estado de ${item.nombre}`}
                  title="Cambiar estado del producto"
                  onClick={() => onCambiarEstado(orden, item)}
                  sx={{ color: 'text.secondary' }}
                >
                  <IconToggleRight size={15} />
                </IconButton>
              )}
              <IconButton
                size="small"
                aria-expanded={desplegado}
                aria-label={`Ficha técnica de ${item.nombre}`}
                title="Ver ficha técnica"
                onClick={() => setAbierto(desplegado ? null : item.nombre)}
                sx={{ color: 'text.secondary' }}
              >
                {desplegado ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
              </IconButton>
            </Box>
            <Collapse in={desplegado} unmountOnExit>
              <Box sx={{ px: 1.5, py: 1.25, borderTop: '1px solid', borderColor: 'divider' }}>
                <FichaTecnica ficha={calcularFichaProducto(item, recetas)} cantidad={item.cantidadSolicitada} unidadMedida={item.unidadMedida} />
              </Box>
            </Collapse>
          </Box>
        )
      })}
    </Box>
  )
}
