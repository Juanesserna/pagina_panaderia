import { Alert, Box, Stack, Typography } from '@mui/material'
import { Button, Modal } from '@shared/ui'
import { formatearMoneda } from '@shared/utils/moneda'
import { formatDuracion, formatFecha } from '@features/produccion/utils/produccionHelpers'
import { obtenerNombreCliente } from '../../utils/pedidosHelpers'
import FilterLabel from '../FilterLabel'

function Dato({ label, value }) {
  return (
    <Box>
      <FilterLabel>{label}</FilterLabel>
      <Typography variant="subtitle2">{value}</Typography>
    </Box>
  )
}

function Planificacion({ plan, entrega, tiempos }) {
  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: 2,
          p: 1.75,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.alt',
        }}
      >
        <Dato label="Entrega" value={entrega} />
        <Dato label="Tiempo estimado" value={formatDuracion(plan.minutos)} />
        <Dato label="Inicio planificado" value={formatFecha(plan.inicio)} />
        <Dato label="Fin estimado" value={formatFecha(plan.fin)} />
      </Box>

      <Box>
        <FilterLabel>Productos a fabricar</FilterLabel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {plan.items.map((item) => (
            <Stack key={item.nombre} direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="body2">
                {item.cantidadSolicitada} {item.unidadMedida} · {item.nombre}
              </Typography>
              <Typography variant="body2">
                {tiempos[item.nombre] ? formatDuracion(tiempos[item.nombre] * item.cantidadSolicitada) : 'Sin tiempo'}
              </Typography>
            </Stack>
          ))}
        </Box>
      </Box>
    </>
  )
}

// `generar` es el objeto que devuelve useGenerarOrden.
export default function GenerarOrdenModal({ generar }) {
  const { pedido, orden, motivos, entrega, plan, omitidos, tiempos, resumen, completadas, procesando, error, cerrar, confirmar } = generar
  if (!pedido) return null

  const bloqueado = Boolean(orden) || motivos.length > 0
  const tardio = !bloqueado && plan?.minutosFaltantes > 0

  return (
    <Modal open onClose={cerrar} title={orden ? 'Orden de producción' : 'Generar orden de producción'} size="md" showDivider>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
        <Typography variant="body2">
          Pedido <b>{pedido.id}</b> · {obtenerNombreCliente(pedido)}
        </Typography>
        <Typography variant="body2">
          Pagado: {formatearMoneda(resumen.totalPagado)} ({resumen.porcentajePagado}%) · Saldo pendiente:{' '}
          {formatearMoneda(resumen.diferenciaPorPagar)}
        </Typography>

        {orden ? (
          <Alert severity="info">
            Este pedido ya tiene la orden {orden.id}, en estado "{orden.estado}", prevista para {orden.fechaPrevista}. Se
            gestiona desde Producción; si se cancela allí, puedes generar otra.
          </Alert>
        ) : (
          <>
            {completadas.length > 0 && plan && (
              <Alert severity="info">
                Ya se completó {completadas.length === 1 ? 'la orden' : 'las órdenes'} {completadas.map((o) => o.id).join(', ')}: esta
                orden solo lleva lo que faltó por producir.
              </Alert>
            )}
            {plan && <Planificacion plan={plan} entrega={entrega} tiempos={tiempos} />}
            {omitidos.length > 0 && (
              <Alert severity="info">
                No entran en la orden porque no se fabrican: {omitidos.map((i) => `${i.cantidad} × ${i.nombre}`).join(', ')}.
              </Alert>
            )}
            {motivos.map((motivo) => (
              <Alert key={motivo} severity="error">
                {motivo}
              </Alert>
            ))}
            {tardio && (
              <Alert severity="warning">
                El tiempo disponible es insuficiente: faltan {formatDuracion(plan.minutosFaltantes)} para cumplir con la
                entrega.
              </Alert>
            )}
            {plan && !tardio && motivos.length === 0 && (
              <Alert severity="success">La producción termina a tiempo para la entrega.</Alert>
            )}
          </>
        )}
        {error && <Alert severity="error">No se pudo generar la orden: {error}</Alert>}

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" size="sm" disabled={procesando} onClick={cerrar}>
            Cerrar
          </Button>
          {!orden && (
            <Button variant={tardio ? 'danger' : 'primary'} size="sm" disabled={bloqueado || procesando} onClick={confirmar}>
              {tardio ? 'Generar de todos modos' : 'Generar orden'}
            </Button>
          )}
        </Stack>
      </Box>
    </Modal>
  )
}
