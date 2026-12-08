import { Box, Stack, Typography } from '@mui/material'
import { Button, Modal, StatusBadge } from '@shared/ui'
import { estadoVariant } from '@features/produccion/constants/produccion.constants'
import {
  calcularInsumos,
  cap,
  contarCompletados,
  documentoGenerador,
  nombreEncargado,
  nombreGenerador,
  nombreOrigen,
  textoCantidadTotal,
  textoFechaFabricacion,
} from '@features/produccion/utils/produccionHelpers'
import DimLabel from '@features/produccion/components/common/DimLabel'
import IndicadorRetraso from '@features/produccion/components/common/IndicadorRetraso'
import HistorialEstados from '@features/produccion/components/detalle/HistorialEstados'
import InsumosRequeridos from '@features/produccion/components/detalle/InsumosRequeridos'
import ProductosOrden from '@features/produccion/components/detalle/ProductosOrden'

const columna = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }

function DetalleContenido({ orden, recetas, ahora, empleados, onCambiarEstado, onClose }) {
  const detalleItems = [
    { label: 'Origen', value: nombreOrigen(orden) },
    ...(orden.franja ? [{ label: 'Franja', value: orden.franja }] : []),
    ...(orden.ventaId ? [{ label: 'Pedido relacionado', value: orden.ventaId }] : []),
    { label: 'Cantidad solicitada', value: textoCantidadTotal(orden) },
    { label: 'Fecha solicitud', value: orden.fechaSolicitud },
    ...(orden.fechaEntrega
      ? [
          { label: 'Fecha de entrega', value: orden.fechaEntrega },
          { label: 'Inicio planificado', value: orden.fechaInicio },
        ]
      : []),
    { label: 'Fecha prevista', value: orden.fechaPrevista },
    { label: 'Fecha fabricación', value: textoFechaFabricacion(orden) },
    { label: 'Generado por', value: nombreGenerador(orden) },
    { label: 'NIT/Cédula', value: documentoGenerador(orden) },
    { label: 'Encargado', value: nombreEncargado(orden, empleados) },
  ]

  return (
    <Box sx={{ ...columna, pt: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2">
          Estado:
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <IndicadorRetraso orden={orden} ahora={ahora} conTiempo />
          <StatusBadge variant={estadoVariant[orden.estado]} dot>
            {cap(orden.estado)}
          </StatusBadge>
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 1.5 }}>
        {detalleItems.map((item) => (
          <Box
            key={item.label}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 0.5,
              borderRadius: 1.5,
              p: 1.5,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.alt',
            }}
          >
            <DimLabel>{item.label}</DimLabel>
            <Typography variant="subtitle2">{item.value}</Typography>
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.5fr) minmax(0, 1fr)' }, gap: 2 }}>
        <Box sx={{ ...columna, gap: 1 }}>
          <DimLabel>
            Productos asociados ({contarCompletados(orden.items)} de {orden.items.length} completados)
          </DimLabel>
          <ProductosOrden orden={orden} recetas={recetas} onCambiarEstado={onCambiarEstado} />
        </Box>

        <Box sx={columna}>
          <Box sx={{ ...columna, gap: 1 }}>
            <DimLabel>Historial de estados</DimLabel>
            <HistorialEstados historial={orden.historial} />
          </Box>
          <InsumosRequeridos insumos={calcularInsumos(orden.items, recetas)} />
        </Box>
      </Box>

      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cerrar
        </Button>
      </Stack>
    </Box>
  )
}

export default function OrdenDetalleModal({ open, onClose, orden, recetas, ahora, empleados, onCambiarEstado }) {
  return (
    <Modal open={open} onClose={onClose} title={`Detalle orden ${orden?.id ?? ''}`} size="lg" showDivider>
      {orden && (
        <DetalleContenido
          key={orden.id}
          orden={orden}
          recetas={recetas}
          ahora={ahora}
          empleados={empleados}
          onCambiarEstado={onCambiarEstado}
          onClose={onClose}
        />
      )}
    </Modal>
  )
}
