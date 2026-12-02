import { IconCircleCheck, IconAlertTriangle, IconClockExclamation } from '@tabler/icons-react'
import { KPICard, KPIGrid } from '@shared/ui'
import { estaRetrasada, formatDuracion, promedioRetraso } from '@features/produccion/utils/produccionHelpers'

export default function ProduccionKPIs({ ordenes, ahora }) {
  const completados = ordenes.filter((o) => o.estado === 'completado').length
  const retrasadas = ordenes.filter((o) => estaRetrasada(o, ahora)).length
  const promedio = promedioRetraso(ordenes, ahora)

  return (
    <KPIGrid>
      <KPICard title="Órdenes completadas" value={completados} icon={<IconCircleCheck size={16} />} variant="success" />
      <KPICard title="Retrasadas" value={retrasadas} icon={<IconAlertTriangle size={16} />} variant="danger" />
      <KPICard
        title="Retraso promedio"
        value={promedio === null ? '—' : formatDuracion(promedio)}
        subtitle={promedio === null ? 'No hay órdenes retrasadas' : undefined}
        icon={<IconClockExclamation size={16} />}
        variant="info"
      />
    </KPIGrid>
  )
}
