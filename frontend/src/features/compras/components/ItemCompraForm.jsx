import { Box, IconButton, Typography } from '@mui/material'
import { IconCalendar, IconChevronDown, IconChevronUp, IconHash, IconPlus, IconX } from '@tabler/icons-react'
import { Input, Select } from '@shared/ui'
import { buscarInsumo, formatearMoneda, opcionesInsumo, subtotalLinea } from '../utils/comprasHelpers'
import { Campo } from './Campo'

// Solo dígitos (pesos enteros)
const aEntero = (texto) => Math.max(0, parseInt(String(texto).replace(/\D/g, ''), 10) || 0)
// Cantidad: admite hasta 3 decimales (2.5 kg); se guarda como texto mientras se escribe
const CANTIDAD_VALIDA = /^\d*\.?\d{0,3}$/

// Una línea de "Productos solicitados": insumo, cantidad, unidad (la del insumo), valor, descuento,
// IVA y, plegable, el lote que se creará en el insumo (vencimiento obligatorio).
export function ItemCompraForm({ item, insumos, errores = {}, loteAbierto, puedeQuitar, onChange, onQuitar, onAlternarLote, onNuevoInsumo }) {
  const unidad = buscarInsumo(insumos, item.idInsumo)?.unidad ?? '—'
  const errorLote = Boolean(errores.fechaVencimiento)

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        p: 2.25,
        borderRadius: 2.5,
        bgcolor: 'background.alt',
        border: '1px solid',
        borderColor: 'divider',
        position: 'relative',
        minWidth: 0,
        boxSizing: 'border-box',
      }}
    >
      {puedeQuitar && (
        <IconButton
          size="small"
          onClick={onQuitar}
          aria-label="Eliminar insumo"
          sx={{ position: 'absolute', top: 8, right: 8, color: 'text.dim', '&:hover': { color: 'error.main', bgcolor: 'action.hover' } }}
        >
          <IconX size={15} />
        </IconButton>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
            lg: 'minmax(200px, 1.6fr) repeat(6, minmax(0, 0.72fr))',
          },
          gap: 1.75,
          alignItems: 'start',
          pr: puedeQuitar ? 3.5 : 0,
          minWidth: 0,
          '& > *': { minWidth: 0 },
        }}
      >
        <Campo label="Insumo" required error={errores.idInsumo}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Select
                options={[{ value: '', label: 'Selecciona un insumo' }, ...opcionesInsumo(insumos)]}
                value={item.idInsumo}
                onChange={(e) => onChange('idInsumo', e.target.value === '' ? '' : Number(e.target.value))}
              />
            </Box>
            {onNuevoInsumo && (
              <IconButton
                size="small"
                onClick={onNuevoInsumo}
                title="Nuevo insumo"
                aria-label="Nuevo insumo"
                sx={{
                  color: 'primary.main',
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  flexShrink: 0,
                  '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main' },
                }}
              >
                <IconPlus size={16} />
              </IconButton>
            )}
          </Box>
        </Campo>
        <Campo label="Cantidad" required error={errores.cantidad}>
          <Input
            value={item.cantidad}
            onChange={(e) => {
              if (CANTIDAD_VALIDA.test(e.target.value)) onChange('cantidad', e.target.value)
            }}
          />
        </Campo>
        <Campo label="Unidad" ayuda="La del insumo">
          <Input value={unidad} disabled />
        </Campo>
        <Campo label="Valor unitario ($)" required error={errores.valorUnitario}>
          <Input placeholder="0" value={item.valorUnitario || ''} onChange={(e) => onChange('valorUnitario', aEntero(e.target.value))} />
        </Campo>
        <Campo label="Descuento (%)" ayuda="Opcional">
          <Input
            placeholder="0"
            value={item.descuento || ''}
            onChange={(e) => onChange('descuento', Math.min(100, aEntero(e.target.value)))}
          />
        </Campo>
        <Campo label="IVA ($)" ayuda="Valor en pesos">
          <Input placeholder="0" value={item.iva || ''} onChange={(e) => onChange('iva', aEntero(e.target.value))} />
        </Campo>
        <Campo label="Subtotal ($)" ayuda="Sin IVA">
          <Input disabled value={formatearMoneda(subtotalLinea(item))} />
        </Campo>
      </Box>

      {/* Lote que se crea en el insumo: subgrupo plegable */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1.75, borderTop: '1px dashed', borderColor: 'divider' }}>
        <Box
          component="button"
          type="button"
          onClick={onAlternarLote}
          aria-expanded={loteAbierto}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            background: 'none',
            border: 'none',
            p: 0,
            cursor: 'pointer',
            textAlign: 'left',
            color: errorLote ? 'error.main' : 'text.secondary',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
            <IconHash size={12} style={{ opacity: 0.5 }} />
            <Typography variant="overline" sx={{ color: 'inherit' }}>
              Lote y vencimiento
            </Typography>
            {!loteAbierto && errorLote && (
              <Typography variant="caption" sx={{ color: 'error.main' }}>
                · {errores.fechaVencimiento}
              </Typography>
            )}
          </Box>
          {loteAbierto ? <IconChevronUp size={14} style={{ opacity: 0.6 }} /> : <IconChevronDown size={14} style={{ opacity: 0.6 }} />}
        </Box>

        {loteAbierto && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            <Campo label="N.º de lote" ayuda="Lo asigna Insumos al guardar la compra">
              <Input value="Se asigna al guardar" disabled leftIcon={<IconHash size={11} />} />
            </Campo>
            <Campo label="Vencimiento" required error={errores.fechaVencimiento}>
              <Input
                type="date"
                value={item.fechaVencimiento}
                onChange={(e) => onChange('fechaVencimiento', e.target.value)}
                leftIcon={<IconCalendar size={12} />}
              />
            </Campo>
            <Campo label="Cantidad que ingresa" ayuda="Se suma al stock del insumo">
              <Input value={`${item.cantidad || 0} ${unidad}`} disabled />
            </Campo>
          </Box>
        )}
      </Box>
    </Box>
  )
}
