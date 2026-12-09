import { Box, Divider, Typography } from '@mui/material'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { useAbonos } from '../hooks/useAbonos'
import { useCambiarEstado } from '../hooks/useCambiarEstado'
import { useComprobante } from '../hooks/useComprobante'
import { useNuevaVenta } from '../hooks/useNuevaVenta'
import { useVentas } from '../hooks/useVentas'
import { useVentasFiltros } from '../hooks/useVentasFiltros'
import CambiarEstadoModal from '../components/estado/CambiarEstadoModal'
import ComprobanteModal from '../components/comprobante/ComprobanteModal'
import NuevaVentaModal from '../components/nueva-venta/NuevaVentaModal'
import PagosModal from '../components/pagos/PagosModal'
import VentasFiltros from '../components/VentasFiltros'
import VentasKPIs from '../components/VentasKPIs'
import VentasTable from '../components/VentasTable'
import VentasToolbar from '../components/VentasToolbar'
import { useRegistroSolicitado } from '@shared/hooks/useRegistroSolicitado'
import { ventasPanelService } from '../services/ventasPanelService'
import { usePuede } from '@features/auth/services/authService'

// La página solo compone: hooks (estado y lógica) + componentes (UI).
export default function VentasPage() {
  const puedeVentas = usePuede('Ventas')
  const { notificaciones, mostrarNotificacion } = useNotificaciones()
  const { ventas, cargando, errorCarga, cambiarEstado } = useVentas()

  const listado = useVentasFiltros(ventas)
  const estadoModal = useCambiarEstado({ cambiarEstado, mostrarNotificacion })
  const comprobante = useComprobante(ventas)
  const pagos = useAbonos({ mostrarNotificacion })
  const nuevaVenta = useNuevaVenta({ mostrarNotificacion })

  // Desde una notificación (compra en la página o comprobante): abre los pagos de esa venta
  useRegistroSolicitado({ registros: ventas, obtener: ventasPanelService.obtener, abrir: pagos.abrir })

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <NotificacionesContainer notificaciones={notificaciones} />

      <VentasKPIs ventas={ventas} />

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <VentasToolbar
          search={listado.search}
          onSearchChange={listado.setSearch}
          onNuevaVenta={puedeVentas('Crear venta') ? nuevaVenta.abrir : undefined}
          filtrosActivos={listado.filtrosActivos}
          cantidadFiltrosActivos={listado.cantidadFiltrosActivos}
          onToggleFiltros={listado.toggleFiltros}
        />

        <Divider />

        <VentasFiltros
          abierto={listado.mostrarFiltros}
          filtros={listado.filtros}
          onChange={listado.setFiltro}
          onLimpiar={listado.limpiarFiltros}
          hayFiltrosActivos={listado.filtrosActivos}
        />

        {(cargando || errorCarga) && (
          <Typography variant="body2" sx={{ px: 2, py: 1.5, color: errorCarga ? 'error.main' : 'text.secondary' }}>
            {errorCarga ?? 'Cargando ventas…'}
          </Typography>
        )}
        <VentasTable
          ventas={listado.paginadas}
          total={listado.total}
          page={listado.page}
          onPageChange={listado.setPage}
          sortKey={listado.sortKey}
          sortDir={listado.sortDir}
          onSort={listado.handleSort}
          onCambiarEstado={puedeVentas('Cambiar estado') ? estadoModal.abrir : undefined}
          onPagos={puedeVentas('Registrar captura de pago') ? pagos.abrir : undefined}
          onVerComprobante={comprobante.abrir}
        />
      </Box>

      <CambiarEstadoModal
        abierto={estadoModal.abierto}
        venta={estadoModal.venta}
        estadoSeleccionado={estadoModal.estadoSeleccionado}
        paso={estadoModal.paso}
        password={estadoModal.password}
        errorPassword={estadoModal.errorPassword}
        procesando={estadoModal.procesando}
        onSeleccionar={estadoModal.setEstadoSeleccionado}
        onPasswordChange={estadoModal.setPassword}
        onRegresarASeleccion={estadoModal.regresarASeleccion}
        onCerrar={estadoModal.cerrar}
        onConfirmar={estadoModal.confirmar}
        puedeAnular={puedeVentas('Anular venta')}
      />
      <ComprobanteModal abierto={comprobante.abierto} venta={comprobante.venta} productos={comprobante.productos} onCerrar={comprobante.cerrar} />
      <PagosModal pagos={pagos} />
      <NuevaVentaModal nuevaVenta={nuevaVenta} />
    </Box>
  )
}
