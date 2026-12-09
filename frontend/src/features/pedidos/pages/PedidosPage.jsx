import { Box, Divider, Typography } from '@mui/material'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { usePedidos } from '../hooks/usePedidos'
import { usePuede } from '@features/auth/services/authService'
import { usePedidosFiltros } from '../hooks/usePedidosFiltros'
import { useCambiarEstadoPedido } from '../hooks/useCambiarEstadoPedido'
import { useAbonosPedido } from '../hooks/useAbonosPedido'
import { useDetallePedido } from '../hooks/useDetallePedido'
import { useNuevoPedido } from '../hooks/useNuevoPedido'
import { useGenerarOrden } from '../hooks/useGenerarOrden'
import { useOrdenesDePedidos } from '../hooks/useOrdenesDePedidos'

import PedidosKPIs from '../components/PedidosKPIs'
import PedidosToolbar from '../components/PedidosToolbar'
import PedidosFiltros from '../components/PedidosFiltros'
import PedidosTable from '../components/PedidosTable'
import CambiarEstadoPedidoModal from '../components/estado/CambiarEstadoPedidoModal'
import ComprobantePedidoModal from '../components/comprobante/ComprobantePedidoModal'
import PagosPedidoModal from '../components/pagos/PagosPedidoModal'
import NuevoPedidoModal from '../components/nuevo-pedido/NuevoPedidoModal'
import GenerarOrdenModal from '../components/orden/GenerarOrdenModal'

export default function PedidosPage() {
  const puedePedidos = usePuede('Pedidos')
  const { notificaciones, mostrarNotificacion } = useNotificaciones()
  const { pedidos, cargando, errorCarga, cambiarEstado } = usePedidos({ mostrarNotificacion })

  const listado = usePedidosFiltros(pedidos)
  const estadoModal = useCambiarEstadoPedido(cambiarEstado)
  const comprobante = useDetallePedido()
  const ordenDePedido = useOrdenesDePedidos()
  const generarOrden = useGenerarOrden({ ordenDePedido, mostrarNotificacion, puedeGenerar: puedePedidos('Generar orden de producción') })
  const pagos = useAbonosPedido({ mostrarNotificacion })
  const nuevoPedido = useNuevoPedido({ mostrarNotificacion })

  const pedidoComprobanteActualizado = comprobante.pedido
    ? pedidos.find((p) => p.id === comprobante.pedido.id) || comprobante.pedido
    : null

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <NotificacionesContainer notificaciones={notificaciones} />

      <PedidosKPIs pedidos={pedidos} />

      <Box
        sx={{
          borderRadius: 2.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <PedidosToolbar
          search={listado.search}
          onSearchChange={listado.setSearch}
          onNuevoPedido={puedePedidos('Crear pedido') ? nuevoPedido.abrir : undefined}
          filtrosActivos={listado.filtrosActivos}
          cantidadFiltrosActivos={listado.cantidadFiltrosActivos}
          onToggleFiltros={listado.toggleFiltros}
        />

        <Divider />

        <PedidosFiltros
          abierto={listado.mostrarFiltros}
          filtros={listado.filtros}
          onChange={listado.setFiltro}
          onLimpiar={listado.limpiarFiltros}
          hayFiltrosActivos={listado.filtrosActivos}
        />

        {(cargando || errorCarga) && (
          <Typography variant="body2" sx={{ px: 2, py: 1.5, color: errorCarga ? 'error.main' : 'text.secondary' }}>
            {errorCarga ?? 'Cargando pedidos…'}
          </Typography>
        )}
        <PedidosTable
          pedidos={listado.paginadas}
          total={listado.total}
          page={listado.page}
          onPageChange={listado.setPage}
          sortKey={listado.sortKey}
          sortDir={listado.sortDir}
          onSort={listado.handleSort}
          onCambiarEstado={puedePedidos('Cambiar estado') ? estadoModal.abrir : undefined}
          onPagos={puedePedidos('Ver abonos') ? pagos.abrir : undefined}
          onVerDetalle={comprobante.abrir}
          ordenDePedido={ordenDePedido}
          onGenerarOrden={generarOrden.abrir}
        />
      </Box>

      <CambiarEstadoPedidoModal
        abierto={estadoModal.abierto}
        pedido={estadoModal.pedido}
        puedeAnular={puedePedidos('Cambiar estado')}
        ordenActiva={estadoModal.pedido ? ordenDePedido(estadoModal.pedido.id) : undefined}
        estadoSeleccionado={estadoModal.estadoSeleccionado}
        onSeleccionar={estadoModal.setEstadoSeleccionado}
        pasoConfirmacion={estadoModal.pasoConfirmacion}
        onSolicitarConfirmacion={estadoModal.solicitarConfirmacion}
        onRegresarASeleccion={estadoModal.regresarASeleccion}
        password={estadoModal.password}
        onPasswordChange={estadoModal.setPassword}
        error={estadoModal.error}
        procesando={estadoModal.procesando}
        onCerrar={estadoModal.cerrar}
        onConfirmar={estadoModal.confirmar}
      />

      <ComprobantePedidoModal
        abierto={comprobante.abierto}
        pedido={pedidoComprobanteActualizado}
        onCerrar={comprobante.cerrar}
      />

      <PagosPedidoModal pagos={pagos} puedeRegistrar={puedePedidos('Registrar abonos')} />
      <GenerarOrdenModal generar={generarOrden} />
      <NuevoPedidoModal nuevoPedido={nuevoPedido} />
    </Box>
  )
}
