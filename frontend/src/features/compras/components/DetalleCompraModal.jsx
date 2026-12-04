import { Box, Typography } from '@mui/material'
import { Button, Modal, StatusBadge } from '@shared/ui'
import { estadoVariant } from '../constants/compras.constants'
import { formatearFechaISO, formatearMoneda, nombreProveedor } from '../utils/comprasHelpers'
import { Campo } from './Campo'

const COLUMNAS_DETALLE = 'minmax(160px, 1.6fr) 0.7fr 0.9fr 0.6fr 0.8fr 0.9fr 1.3fr 0.9fr'
const ENCABEZADOS = [
  ['Insumo', 'left'],
  ['Cant.', 'right'],
  ['Valor unit.', 'right'],
  ['Desc.', 'right'],
  ['IVA', 'right'],
  ['Subtotal', 'right'],
  ['Lote', 'left'],
  ['Vence', 'left'],
]

function FilaResumen({ etiqueta, valor, destacado = false }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 3 }}>
      <Typography variant={destacado ? 'subtitle1' : 'body2'} sx={{ color: destacado ? 'text.primary' : 'text.secondary' }}>
        {etiqueta}
      </Typography>
      <Typography variant={destacado ? 'subtitle1' : 'body2'}>{valor}</Typography>
    </Box>
  )
}

export function DetalleCompraModal({ open, compra, proveedores, onClose }) {
  const subtotal = compra ? compra.detalle.reduce((s, d) => s + (d.subtotal || 0), 0) : 0
  const descuentoGeneral = compra ? Math.round((subtotal * (compra.descuento || 0)) / 100) : 0

  return (
    <Modal open={open} onClose={onClose} title="Detalle de compra" size="lg" showDivider>
      {compra && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 2, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Campo label="Orden de compra">
              <Typography variant="subtitle1">{compra.id}</Typography>
            </Campo>
            <Campo label="Proveedor">
              <Typography variant="subtitle1">{nombreProveedor(proveedores, compra.proveedorId)}</Typography>
            </Campo>
            <Campo label="Estado">
              <Box>
                <StatusBadge variant={estadoVariant[compra.estado]} dot>
                  {compra.estado}
                </StatusBadge>
              </Box>
            </Campo>
            <Campo label="Fecha de registro">
              <Typography variant="subtitle1">{compra.fecha}</Typography>
            </Campo>
            <Campo label="Número de factura">
              <Typography variant="subtitle1">{compra.numeroFactura || '—'}</Typography>
            </Campo>
            <Campo label="Fecha de la factura">
              <Typography variant="subtitle1">
                {formatearFechaISO(compra.fechaFactura)}
                {compra.horaFacturacion ? ` · ${compra.horaFacturacion}` : ''}
              </Typography>
            </Campo>
          </Box>

          <Campo label="Insumos recibidos">
            <Box sx={{ overflowX: 'auto', borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ minWidth: 760 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: COLUMNAS_DETALLE, gap: 1, px: 1.5, py: 1, bgcolor: 'background.alt', borderBottom: '1px solid', borderColor: 'divider' }}>
                  {ENCABEZADOS.map(([texto, alineado]) => (
                    <Typography key={texto} variant="overline" sx={{ textAlign: alineado }}>
                      {texto}
                    </Typography>
                  ))}
                </Box>
                {compra.detalle.map((item, idx) => (
                  <Box
                    key={item.idLote ?? idx}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: COLUMNAS_DETALLE,
                      gap: 1,
                      alignItems: 'center',
                      px: 1.5,
                      py: 1,
                      borderTop: idx > 0 ? '1px solid' : 'none',
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="body1">{item.nombre}</Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>
                      {item.cantidad} {item.unidad}
                    </Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>
                      {formatearMoneda(item.valorUnitario)}
                    </Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>
                      {item.descuento ? `${item.descuento}%` : '—'}
                    </Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>
                      {formatearMoneda(item.iva)}
                    </Typography>
                    <Typography variant="body2" sx={{ textAlign: 'right' }}>
                      {formatearMoneda(item.subtotal)}
                    </Typography>
                    <Typography variant="mono">{item.codigoLote || '—'}</Typography>
                    <Typography variant="body2">{formatearFechaISO(item.fechaVencimiento)}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Campo>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, alignSelf: 'flex-end', width: { xs: '100%', sm: 300 } }}>
            <FilaResumen etiqueta="Subtotal (sin IVA)" valor={formatearMoneda(subtotal)} />
            {compra.descuento > 0 && (
              <FilaResumen etiqueta={`Descuento general (${compra.descuento}%)`} valor={`−${formatearMoneda(descuentoGeneral)}`} />
            )}
            <FilaResumen etiqueta="IVA total" valor={formatearMoneda(compra.ivaTotal)} />
            <Box sx={{ pt: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
              <FilaResumen etiqueta="Total facturado" valor={formatearMoneda(compra.total)} destacado />
            </Box>
          </Box>

          {compra.notas && (
            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.alt', border: '1px solid', borderColor: 'divider' }}>
              <Campo label="Notas / observaciones">
                <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
                  {compra.notas}
                </Typography>
              </Campo>
            </Box>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cerrar ventana
            </Button>
          </Box>
        </Box>
      )}
    </Modal>
  )
}
