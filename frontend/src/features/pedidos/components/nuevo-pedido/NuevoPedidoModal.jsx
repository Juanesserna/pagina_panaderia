import { Alert, Box, Divider, Stack } from '@mui/material'
import { formatDuracion } from '@features/produccion/utils/produccionHelpers'
import CatalogoProductos from '@features/ventas/components/nueva-venta/CatalogoProductos'
import ResumenVenta from '@features/ventas/components/nueva-venta/ResumenVenta'
import { Button, Modal } from '@shared/ui'
import NuevoPedidoEncabezado from './NuevoPedidoEncabezado'

// Modal master-detail: catálogo (izquierda) + resumen (derecha), el mismo de Ventas.
// En un pedido el catálogo no se limita al stock: se descuenta al completarlo.
// `nuevoPedido` es lo que devuelve useNuevoPedido().
export default function NuevoPedidoModal({ nuevoPedido: np }) {
  return (
    <Modal
      open={np.abierto}
      onClose={np.cerrar}
      title="Nuevo pedido"
      size="xl"
      showDivider
      contentSx={{ maxHeight: '85vh' }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1.5 }}>
        <NuevoPedidoEncabezado
          fecha={np.fecha}
          hora={np.hora}
          buscador={np.buscador}
          metodo={np.metodo}
          onMetodoChange={np.setMetodo}
          pagoDividido={np.pagoDividido}
          onPagoDivididoChange={np.setPagoDividido}
          fechaEntrega={np.fechaEntrega}
          onFechaEntregaChange={np.setFechaEntrega}
          horaEntrega={np.horaEntrega}
          onHoraEntregaChange={np.setHoraEntrega}
          errorEntrega={np.errorFechaEntrega}
        />

        {np.minutosFaltantes > 0 && (
          <Alert severity="warning">
            El tiempo disponible es insuficiente: faltan {formatDuracion(np.minutosFaltantes)} para producir este pedido antes
            de la entrega.
          </Alert>
        )}

        <Divider />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.15fr 1fr' }, gap: 2.5, alignItems: 'stretch' }}>
          <CatalogoProductos
            productos={np.productosFiltrados}
            cargando={np.cargandoCatalogo}
            limitarAlStock={false}
            busqueda={np.busqueda}
            onBusquedaChange={np.onBusquedaChange}
            onAgregar={np.agregarProducto}
            onAgregarPrimero={np.agregarPrimeraCoincidencia}
          />
          <ResumenVenta
            items={np.items}
            total={np.total}
            puedeRegistrar={np.puedeRegistrar}
            guardando={np.guardando}
            textoBoton="Registrar pedido"
            onCantidad={np.actualizarCantidad}
            onQuitar={np.quitarProducto}
            onRegistrar={np.confirmar}
          />
        </Box>

        <Stack sx={{ justifyContent: 'flex-end' }} direction="row" spacing={1}>
          <Button variant="secondary" size="sm" onClick={np.cerrar}>
            Cancelar
          </Button>
        </Stack>
      </Box>
    </Modal>
  )
}
