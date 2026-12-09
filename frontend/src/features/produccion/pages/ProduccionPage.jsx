import { useState } from 'react'
import { Box, Typography, Divider } from '@mui/material'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { useOrdenes } from '@features/produccion/hooks/useOrdenes'
import { useCatalogoProductos } from '@features/produccion/hooks/useCatalogoProductos'
import { useOrdenesFiltros } from '@features/produccion/hooks/useOrdenesFiltros'
import { useOrdenForm } from '@features/produccion/hooks/useOrdenForm'
import { useAhora } from '@features/produccion/hooks/useAhora'
import { useEncargados } from '@features/produccion/hooks/useEncargados'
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
import { usePuede } from '@features/auth/services/authService'

export default function ProduccionPage() {
  const { ordenes, cargando, errorCarga, crearOrden, actualizarOrden, cambiarEstadoProducto, cancelarOrden, eliminarOrden } = useOrdenes()
  const { catalogo, idsProductos, recetas, tiempos, unidades } = useCatalogoProductos()
  const puedeProduccion = usePuede('Producción')
  const ahora = useAhora()
  const encargados = useEncargados(puedeProduccion('Crear') || puedeProduccion('Editar'))
  const filtros = useOrdenesFiltros(ordenes, ahora)
  const form = useOrdenForm(catalogo, tiempos, unidades, idsProductos)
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

  // El backend revisa que alcancen los insumos y los descuenta; si no alcanzan, avisa cuáles faltan.
  const handleConfirmarOrden = async () => {
    const nueva = form.mode === 'nueva'
    const res = await form.confirmar((items, idEncargado) =>
      nueva ? crearOrden({ items, idEncargado }) : actualizarOrden(form.editingId, { items, idEncargado })
    )
    if (res.ok) {
      mostrarNotificacion('exito', nueva ? 'Orden creada' : 'Orden actualizada', `Orden ${res.orden.id}: se descontaron los insumos de la receta`)
    } else if (res.error) {
      mostrarNotificacion('error', 'No se pudo guardar la orden', res.error)
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <ProduccionKPIs ordenes={ordenes} ahora={ahora} />

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <ProduccionToolbar
          search={filtros.search}
          onSearchChange={filtros.setSearch}
          onNuevaOrden={puedeProduccion('Crear') ? form.abrirNueva : undefined}
          filtrosActivos={filtros.filtrosActivos}
          cantidadFiltrosActivos={filtros.cantidadFiltrosActivos}
          onToggleFiltros={() => setShowFiltros((v) => !v)}
        />
        <Divider />
        <ProduccionFiltros open={showFiltros} filtros={filtros} />
        {(cargando || errorCarga) && (
          <Typography variant="body2" sx={{ px: 2, py: 1.5, color: errorCarga ? 'error.main' : 'text.secondary' }}>
            {errorCarga ?? 'Cargando órdenes…'}
          </Typography>
        )}
        <OrdenesTable
          ordenes={filtros.paginated}
          ahora={ahora}
          page={filtros.page}
          total={filtros.total}
          onPageChange={filtros.setPage}
          sortKey={filtros.sortKey}
          sortDir={filtros.sortDir}
          onSort={filtros.handleSort}
          onVerDetalle={handleVerDetalle}
          onEditar={puedeProduccion('Editar') ? form.abrirEditar : undefined}
          onEliminar={puedeProduccion('Eliminar') ? eliminacion.abrir : undefined}
          onCancelar={puedeProduccion('Editar') ? cambio.abrirCancelacion : undefined}
        />
      </Box>

      <OrdenDetalleModal
        open={showDetalle}
        onClose={() => setShowDetalle(false)}
        orden={ordenes.find((o) => o.id === selectedId)}
        recetas={recetas}
        ahora={ahora}
        onCambiarEstado={puedeProduccion('Cambiar estado') ? cambio.abrirProducto : undefined}
      />

      <OrdenFormModal form={form} encargados={encargados} onConfirmar={handleConfirmarOrden} />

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
