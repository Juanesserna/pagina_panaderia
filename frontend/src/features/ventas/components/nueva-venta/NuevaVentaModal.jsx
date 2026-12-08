import { Box, Divider, Stack } from '@mui/material'
import { Button, Modal } from '@shared/ui'
import CatalogoProductos from './CatalogoProductos'
import NuevaVentaEncabezado from './NuevaVentaEncabezado'
import NuevoClienteModal from './NuevoClienteModal'
import ResumenVenta from './ResumenVenta'

// Modal master-detail: catálogo (izquierda) + resumen (derecha).
// `nuevaVenta` es lo que devuelve useNuevaVenta().
export default function NuevaVentaModal({ nuevaVenta: nv }) {
  return (
    <Modal
      open={nv.abierto}
      onClose={nv.cerrar}
      title="Nueva venta"
      size="xl"
      showDivider
      contentSx={{ maxHeight: '85vh' }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1.5 }}>
        <NuevaVentaEncabezado
          fecha={nv.fecha}
          hora={nv.hora}
          clientes={nv.clientes}
          cliente={nv.cliente}
          textoCliente={nv.textoCliente}
          onClienteChange={nv.setCliente}
          onClienteInputChange={nv.onClienteInputChange}
          onCrearCliente={nv.abrirNuevoCliente}
          metodo={nv.metodo}
          onMetodoChange={nv.setMetodo}
        />

        <Divider />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.15fr 1fr' }, gap: 2.5, alignItems: 'stretch' }}>
          <CatalogoProductos
            productos={nv.productosFiltrados}
            cargando={nv.cargandoCatalogo}
            busqueda={nv.busqueda}
            onBusquedaChange={nv.onBusquedaChange}
            onAgregar={nv.agregarProducto}
            onAgregarPrimero={nv.agregarPrimeraCoincidencia}
          />
          <ResumenVenta
            items={nv.items}
            total={nv.total}
            puedeRegistrar={nv.puedeRegistrar}
            guardando={nv.guardando}
            onCantidad={nv.actualizarCantidad}
            onQuitar={nv.quitarProducto}
            onRegistrar={nv.confirmar}
          />
        </Box>

        <Stack sx={{ justifyContent: 'flex-end' }} direction="row" spacing={1}>
          <Button variant="secondary" size="sm" onClick={nv.cerrar}>
            Cancelar
          </Button>
        </Stack>
      </Box>

      <NuevoClienteModal
        datos={nv.nuevoCliente}
        onCambiar={nv.cambiarNuevoCliente}
        onCancelar={nv.cancelarNuevoCliente}
        onGuardar={nv.guardarNuevoCliente}
      />
    </Modal>
  )
}
