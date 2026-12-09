import { IconBan, IconReceipt, IconShoppingBag, IconTrendingUp } from '@tabler/icons-react'
import { KPICard, KPIGrid } from '@shared/ui'
import { formatearMoneda } from '../utils/dashboardHelpers'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// Todo es del rango elegido. Ventas: solo las completadas (ventas y pedidos).
export function DashboardKpis({ kpis, etiquetaPeriodo }) {
  return (
    <KPIGrid>
      <KPICard
        title="Ventas del período"
        value={formatearMoneda(kpis.ventas)}
        subtitle={`${plural(kpis.numVentas, 'venta completada', 'ventas completadas')} · ${etiquetaPeriodo}`}
        icon={<IconTrendingUp size={16} />}
        variant="accent"
      />
      <KPICard
        title="Compras del período"
        value={formatearMoneda(kpis.compras)}
        subtitle={`${plural(kpis.numCompras, 'compra', 'compras')} · ${etiquetaPeriodo}`}
        icon={<IconShoppingBag size={16} />}
        variant="warning"
      />
      <KPICard
        title="Pedidos"
        value={kpis.pedidos}
        subtitle={`Recibidos · ${etiquetaPeriodo}`}
        icon={<IconReceipt size={16} />}
        variant="success"
      />
      <KPICard
        title="Anulados"
        value={kpis.anulados}
        subtitle={`Ventas y pedidos · ${etiquetaPeriodo}`}
        icon={<IconBan size={16} />}
        variant="danger"
      />
    </KPIGrid>
  )
}
