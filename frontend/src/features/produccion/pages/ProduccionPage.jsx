import { useState } from 'react'
import { Box, Typography, Divider } from '@mui/material'
import { esEncargadoDisponible, SIN_ENCARGADO } from '@features/produccion/utils/produccionHelpers'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { useOrdenes } from '@features/produccion/hooks/useOrdenes'
import { useCatalogoProductos } from '@features/produccion/hooks/useCatalogoProductos'
import { useOrdenesFiltros } from '@features/produccion/hooks/useOrdenesFiltros'
import { useOrdenForm } from '@features/produccion/hooks/useOrdenForm'
import { useAhora } from '@features/produccion/hooks/useAhora'
import { useEmpleados } from '@features/produccion/hooks/useEmpleados'
import { useCambioEstado } from '@features/produccion/hooks/useCambioEstado'
import { useEliminarOrden } from '@features/produccion/hooks/useEliminarOrden'
import ProduccionKPIs from '@features/produccion/components/ProduccionKPIs'
import ProduccionToolbar from '@features/produccion/components/ProduccionToolbar'
import ProduccionFiltros from '@features/produccion/components/ProduccionFiltros'
import OrdenesTable from '@features/produccion/components/OrdenesTable'
import OrdenDetalleModal from '@features/produccion/components/modals/OrdenDetalleModal'
import { useRegistroSolicitado } from '@shared/hooks/useRegistroSolicitado'
import OrdenFormModal from '@features/produccion/components/modals/OrdenFormModal'
import CambiarEstadoModal from '@features/produccion/components/modals/CambiarEstadoModal'
import EliminarOrdenModal from '@features/produccion/components/modals/EliminarOrdenModal'

export default function ProduccionPage() {
  const { ordenes, usuario, siguienteId, crearOrden, actualizarOrden, cambiarEstadoProducto, cancelarOrden, eliminarOrden } = useOrdenes()
  const { catalogo, recetas, tiempos, unidades } = useCatalogoProductos()
  const ahora = useAhora()
  const { empleados, panaderos } = useEmpleados()
  const filtros = useOrdenesFiltros(ordenes, ahora)
  const form = useOrdenForm(catalogo, tiempos, unidades)
  const { notificaciones, mostrarNotificacion } = useNotificaciones()
  const cambio = useCambioEstado({ cambiarEstadoProducto, cancelarOrden, mostrarNotificacion })
  const eliminacion = useEliminarOrden({ eliminarOrden, mostrarNotificacion })

  // Estado puramente de UI de la página
  const [showFiltros, setShowFiltros] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [showDetalle, setShowDetalle] = useState(false)

  const handleVerDetalle = (orden) => {
    setSelectedId(orden.id)
    setShowDetalle(true)
  }

  // Desde una notificación (orden nueva o terminada): abre el detalle de esa orden
  useRegistroSolicitado({ registros: ordenes, abrir: handleVerDetalle })

  const handleConfirmarOrden = () => {
    if (form.items.length === 0) return
    const encargado = form.encargado === SIN_ENCARGADO ? null : form.encargado
    const existente = form.mode === 'nueva' ? null : ordenes.find(orden => orden.id === form.editingId)?.encargado
    if (encargado && encargado !== existente && !esEncargadoDisponible(encargado)) {
      mostrarNotificacion('error', 'El encargado ya no está disponible. Selecciona un panadero activo.')
      return
    }
    if (form.mode === 'nueva') {
      crearOrden({ id: form.formId, fechaSolicitud: form.fechaSolicitud, items: form.items, encargado })
    } else if (form.editingId) {
      actualizarOrden(form.editingId, { items: form.items, encargado })
    }
    form.cerrar()
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <ProduccionKPIs ordenes={ordenes} ahora={ahora} />

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <ProduccionToolbar
          search={filtros.search}
          onSearchChange={filtros.setSearch}
          onNuevaOrden={() => form.abrirNueva(siguienteId())}
          filtrosActivos={filtros.filtrosActivos}
          cantidadFiltrosActivos={filtros.cantidadFiltrosActivos}
          onToggleFiltros={() => setShowFiltros((v) => !v)}
        />
        <Divider />
        <ProduccionFiltros open={showFiltros} filtros={filtros} />
        <OrdenesTable
          ordenes={filtros.paginated}
          usuario={usuario}
          ahora={ahora}
          page={filtros.page}
          total={filtros.total}
          onPageChange={filtros.setPage}
          sortKey={filtros.sortKey}
          sortDir={filtros.sortDir}
          onSort={filtros.handleSort}
          onVerDetalle={handleVerDetalle}
          onEditar={form.abrirEditar}
          onEliminar={eliminacion.abrir}
          onCancelar={cambio.abrirCancelacion}
        />
      </Box>

      <OrdenDetalleModal
        open={showDetalle}
        onClose={() => setShowDetalle(false)}
        orden={ordenes.find((o) => o.id === selectedId)}
        recetas={recetas}
        ahora={ahora}
        empleados={empleados}
        onCambiarEstado={cambio.abrirProducto}
      />

      <OrdenFormModal form={form} usuario={usuario} empleados={empleados} panaderos={panaderos} onConfirmar={handleConfirmarOrden} />

      <CambiarEstadoModal cambio={cambio} />

      <EliminarOrdenModal eliminacion={eliminacion} />

      <NotificacionesContainer notificaciones={notificaciones} />

      <Typography
        variant="caption"
        component="footer"
        sx={{ display: 'block', pt: 2, pb: 2, borderTop: '1px solid', borderColor: 'divider', textAlign: 'center', color: 'text.dim' }}
      >
        © 2026 Al Horno. Todos los derechos reservados a la institución educativa SENA
      </Typography>
    </Box>
  )
}
