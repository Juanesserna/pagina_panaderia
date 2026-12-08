import { Box, Checkbox, FormControlLabel, Stack, Switch, Typography } from '@mui/material'
import { Input, Select } from '@shared/ui'
import { FRANJAS_PRODUCCION, HORA_FRANJA, UNIDADES_PRODUCTO } from '../comunes/opcionesProducto'
import FieldLabel from './FieldLabel'

// Datos de producción del producto: unidad, si se fabrica, su tiempo por unidad y,
// si es automático, las franjas en las que se genera la orden.
export default function CamposProduccion({ formulario, cambiarCampo, tocar, mensajeError }) {
  const seProduce = Boolean(formulario.requiereProduccion)
  const automatico = seProduce && Boolean(formulario.produccionAutomatica)
  const franjas = formulario.horariosProduccion ?? []

  const alternarFranja = (franja) => {
    const nuevas = franjas.includes(franja) ? franjas.filter((f) => f !== franja) : [...franjas, franja]
    // Se conservan en el orden del día
    cambiarCampo('horariosProduccion', FRANJAS_PRODUCCION.filter((f) => nuevas.includes(f)))
  }

  const cambiarSeProduce = (_, valor) => {
    cambiarCampo('requiereProduccion', valor)
    if (!valor) cambiarCampo('produccionAutomatica', false)
  }

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 3 }}>
        <Box>
          <FieldLabel required>UNIDAD DE MEDIDA</FieldLabel>
          <Select
            options={UNIDADES_PRODUCTO}
            value={formulario.unidadMedida}
            onChange={(e) => cambiarCampo('unidadMedida', e.target.value)}
          />
        </Box>

        <Box>
          <FieldLabel required={false}>SE PRODUCE EN LA PANADERÍA</FieldLabel>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Switch checked={seProduce} onChange={cambiarSeProduce} slotProps={{ input: { 'aria-label': 'Se produce' } }} />
            <Typography variant="subtitle1">{seProduce ? 'Sí' : 'No, se compra listo'}</Typography>
          </Box>
        </Box>
      </Box>

      {seProduce && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 3 }}>
          <Box>
            <FieldLabel required helperText="Minutos por unidad; se usa para calcular la fecha prevista">
              TIEMPO DE PRODUCCIÓN (MIN)
            </FieldLabel>
            <Input
              type="number"
              min={1}
              placeholder="5"
              value={formulario.tiempoProduccion}
              onChange={(e) => {
                if (e.target.value === '' || /^\d+$/.test(e.target.value)) cambiarCampo('tiempoProduccion', e.target.value)
              }}
            />
            {mensajeError('tiempoProduccion')}
          </Box>

          <Box>
            <FieldLabel required={false} helperText="Genera una orden diaria al inicio de cada franja">
              PRODUCCIÓN AUTOMÁTICA
            </FieldLabel>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Switch
                checked={automatico}
                onChange={(_, valor) => cambiarCampo('produccionAutomatica', valor)}
                slotProps={{ input: { 'aria-label': 'Producción automática' } }}
              />
              <Typography variant="subtitle1">{automatico ? 'Sí' : 'No'}</Typography>
            </Box>
          </Box>
        </Box>
      )}

      {automatico && (
        <Box onBlur={() => tocar('horariosProduccion')}>
          <FieldLabel required>FRANJAS DE PRODUCCIÓN</FieldLabel>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
            {FRANJAS_PRODUCCION.map((franja) => (
              <FormControlLabel
                key={franja}
                control={<Checkbox size="small" checked={franjas.includes(franja)} onChange={() => alternarFranja(franja)} />}
                label={
                  <Typography variant="body1">
                    {franja}{' '}
                    <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>
                      {HORA_FRANJA[franja]}
                    </Typography>
                  </Typography>
                }
              />
            ))}
          </Box>
          {mensajeError('horariosProduccion')}
        </Box>
      )}
    </Stack>
  )
}
