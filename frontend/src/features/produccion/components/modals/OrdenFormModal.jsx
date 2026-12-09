import { Box, Stack, Divider } from '@mui/material'
import { Button, Modal, Select } from '@shared/ui'
import { useSesion } from '@features/auth/services/authService'
import { cap, documentoGenerador, nombreGenerador, nombreOrigen, opcionesEncargado } from '@features/produccion/utils/produccionHelpers'
import CampoEstatico from '@features/produccion/components/common/CampoEstatico'
import FilterLabel from '@features/produccion/components/common/FilterLabel'
import CatalogoProductos from '@features/produccion/components/orden-form/CatalogoProductos'
import ResumenOrden from '@features/produccion/components/orden-form/ResumenOrden'

// Modal Nueva orden / Editar (master-detail).
// `form` es el objeto que devuelve useOrdenForm.
// Una orden nueva la genera quien tiene la sesión; el encargado es un panadero con cuenta activa.
export default function OrdenFormModal({ form, encargados = [], onConfirmar }) {
  const { open, mode, editingId, editingOrden } = form
  const { usuario } = useSesion()
  const generador = { generadoPor: { nombre: usuario?.nombre, documento: usuario?.documento } }
  const estadoEditandoLabel = editingOrden ? cap(editingOrden.estado) : ''

  return (
    <Modal
      open={open}
      onClose={form.cerrar}
      title={mode === 'nueva' ? 'Nueva orden' : `Editar orden ${editingId}`}
      size="xl"
      showDivider
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: '20px' }}>
        {/* Parte superior: ID, fechas, estado, generado por y NIT/Cédula */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(auto-fill, minmax(170px, 1fr))' },
            gap: 2,
            alignItems: 'end',
          }}
        >
          {mode === 'nueva' && (
            <>
              <CampoEstatico label="ID de orden" value="Se asigna al guardar" />
              <CampoEstatico label="Origen" value="Manual" />
              <CampoEstatico label="Fecha solicitud" value={form.fechaSolicitud} />
              <CampoEstatico label="Fecha prevista" value={form.fechaPrevista} />
              <CampoEstatico label="Fecha fabricación" value="Por definir" />
              <CampoEstatico label="Estado" value="Pendiente" />
              <CampoEstatico label="NIT/Cédula" value={documentoGenerador(generador)} />
              <CampoEstatico label="Generado por" value={nombreGenerador(generador)} />
            </>
          )}

          {mode === 'editar' && editingOrden && (
            <>
              <CampoEstatico label="ID de orden" value={editingOrden.id} />
              <CampoEstatico label="Origen" value={nombreOrigen(editingOrden)} />
              <CampoEstatico label="Fecha solicitud" value={editingOrden.fechaSolicitud} />
              <CampoEstatico label="Fecha prevista" value={form.fechaPrevista} />
              <CampoEstatico label="Fecha fabricación" value={editingOrden.fechaFabricacion || 'Por definir'} />
              <CampoEstatico label="Estado" value={estadoEditandoLabel} />
              <CampoEstatico label="NIT/Cédula" value={documentoGenerador(editingOrden)} />
              <CampoEstatico
                label="Generado por"
                value={nombreGenerador(editingOrden)}
              />
              {editingOrden.ventaId && (
                <CampoEstatico label="Pedido relacionado" value={editingOrden.ventaId} />
              )}
            </>
          )}
          <Box sx={{ minWidth: 0 }}>
            <FilterLabel>Encargado</FilterLabel>
            <Select
              options={opcionesEncargado(encargados, editingOrden?.encargado)}
              value={form.encargado}
              onChange={(e) => form.setEncargado(e.target.value)}
            />
          </Box>
        </Box>

        <Divider />

        {/* Master-detail: catálogo (izquierda) + resumen (derecha) */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.15fr 1fr' }, gap: 2.5, alignItems: 'stretch' }}>
          <CatalogoProductos
            productos={form.productosFiltrados}
            unidades={form.unidades}
            busqueda={form.busqueda}
            onBusquedaChange={form.setBusqueda}
            onAgregar={form.agregarProducto}
            onAgregarPrimero={form.agregarPrimerCoincidente}
          />
          <ResumenOrden
            items={form.items}
            onQuitar={form.quitarProducto}
            onActualizarCantidad={form.actualizarCantidad}
            onConfirmar={onConfirmar}
            guardando={form.guardando}
          />
        </Box>

        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" size="sm" disabled={form.guardando} onClick={form.cerrar}>
            Cancelar
          </Button>
        </Stack>
      </Box>
    </Modal>
  )
}
