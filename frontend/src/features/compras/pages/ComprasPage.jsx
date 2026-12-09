import { useState } from 'react'
import { Box, Divider } from '@mui/material'
import { Pagination } from '@shared/ui'
import { PAGE_SIZE, ESTADO } from '../constants/compras.constants'
import { useCompras } from '../hooks/useCompras'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { usePuede } from '@features/auth/services/authService'
import { exportarComprasExcel, exportarComprasPDF } from '../utils/comprasExport'
import { CambiarEstadoModal } from '../components/CambiarEstadoModal'
import { ComprasKpis } from '../components/ComprasKpis'
import { ComprasTable } from '../components/ComprasTable'
import { ComprasToolbar } from '../components/ComprasToolbar'
import { DetalleCompraModal } from '../components/DetalleCompraModal'
import { ExportarComprasModal } from '../components/ExportarComprasModal'
import { FiltrosComprasPanel } from '../components/FiltrosComprasPanel'
import { NuevaCompraModal } from '../components/NuevaCompraModal'

// Pantalla de Compras: solo une las piezas. La lógica vive en hooks/, las reglas en utils/,
// los datos en services/ y cada bloque visual en components/.
export default function ComprasPage() {
  const c = useCompras()
  const puedeCompras = usePuede('Compras')
  const { notificaciones, mostrarNotificacion: notificar, cerrarNotificacion } = useNotificaciones()

  const [mostrarFiltros, setMostrarFiltros] = useState(false)
  const [exportarAbierto, setExportarAbierto] = useState(false)

  // Un solo modal abierto a la vez: { tipo, id }. Al cerrar se conserva el id para que el contenido
  // no desaparezca durante la animación de cierre.
  const [modal, setModal] = useState({ tipo: null, id: null })
  const abrir = (tipo, compra) => setModal({ tipo, id: compra?.id ?? null })
  const cerrar = () => setModal((prev) => ({ ...prev, tipo: null }))
  const compraActiva = c.compras.find((x) => x.id === modal.id) ?? null

  // Ejecuta una operación, avisa el resultado y devuelve si salió bien
  const ejecutar = async (operacion, titulo, mensaje) => {
    try {
      await operacion()
      notificar('exito', titulo, mensaje)
      return true
    } catch (error) {
      notificar('error', 'No se pudo completar la acción', error.message)
      return false
    }
  }

  const crearCompra = async (datos) => {
    if (await ejecutar(() => c.crear(datos), 'Nueva orden', 'Nueva orden de compra creada con éxito')) cerrar()
  }

  const cambiarEstado = async (nuevoEstado) => {
    if (compraActiva && compraActiva.estado === ESTADO.ANULADO) {
      notificar('advertencia', 'No se puede cambiar', 'Una orden anulada ya no se puede modificar')
      return
    }
    if (await ejecutar(() => c.cambiarEstado(modal.id, nuevoEstado), 'Cambio de estado', `Estado de la orden ${modal.id} actualizado a ${nuevoEstado}`)) cerrar()
  }

  const exportar = async ({ fechaDesde, fechaHasta, formato }) => {
  try {
    const params = { fechaDesde, fechaHasta }

    if (formato === 'pdf') {
      await exportarComprasPDF(
        c.compras,
        c.catalogos.proveedores,
        params
      )
    } else {
      await exportarComprasExcel(
        c.compras,
        c.catalogos.proveedores,
        params
      )
    }

    setExportarAbierto(false)

    notificar(
      'exito',
      'Exportación completada',
      `Archivo ${formato.toUpperCase()} generado correctamente`
    )

    return true
  } catch (error) {
    notificar('error', 'No se pudo exportar', error.message)
    return false
  }
}

  const mensajeVacio = c.cargando
    ? 'Cargando órdenes…'
    : c.errorCarga
      ? 'No se pudieron cargar las órdenes'
      : 'Sin órdenes encontradas'

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <NotificacionesContainer notificaciones={notificaciones} onClose={cerrarNotificacion} />

      <ComprasKpis kpis={c.kpis} />

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        <ComprasToolbar
          busqueda={c.busqueda}
          onBusquedaChange={c.cambiarBusqueda}
          onNueva={puedeCompras('Crear') ? () => abrir('nueva') : undefined}
          onExportar={() => setExportarAbierto(true)}
          onToggleFiltros={() => setMostrarFiltros((v) => !v)}
          cantidadFiltros={c.cantidadFiltros}
        />

        <Divider />

        <FiltrosComprasPanel
          abierto={mostrarFiltros}
          filtros={c.filtros}
          proveedores={c.catalogos.proveedores}
          categorias={c.catalogos.categorias}
          onChange={c.cambiarFiltro}
          onLimpiar={c.limpiarFiltros}
          hayFiltros={c.cantidadFiltros > 0}
        />

        <ComprasTable
          compras={c.paginadas}
          proveedores={c.catalogos.proveedores}
          ordenKey={c.orden.key}
          ordenDir={c.orden.dir}
          onOrdenar={c.alternarOrden}
          mensajeVacio={mensajeVacio}
          onVer={(compra) => abrir('ver', compra)}
          onCambiarEstado={puedeCompras('Cambiar estado') ? (compra) => abrir('estado', compra) : undefined}
        />

        <Box sx={{ px: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
          <Pagination page={c.paginaActual} total={c.filtradas.length} pageSize={PAGE_SIZE} onPageChange={c.setPage} />
        </Box>
      </Box>

      <NuevaCompraModal
        open={modal.tipo === 'nueva'}
        onClose={cerrar}
        compras={c.compras}
        proveedores={c.catalogos.proveedores}
        insumos={c.catalogos.insumos}
        categorias={c.catalogos.categorias}
        unidades={c.catalogos.unidades}
        onConfirmar={crearCompra}
        onInvalido={() => notificar('advertencia', 'Datos incompletos', 'Revisa los campos marcados en rojo')}
        onCrearProveedor={async (datos) => {
          try {
            const nuevo = await c.crearProveedor(datos)
            notificar('exito', 'Proveedor creado', `${nuevo.nombre} agregado correctamente`)
            return nuevo
          } catch (error) {
            notificar('error', 'No se pudo crear el proveedor', error.message)
            return null
          }
        }}
        onCrearInsumo={async (datos) => {
          try {
            const nuevo = await c.crearInsumo(datos)
            notificar('exito', 'Insumo creado', `${nuevo.nombre} agregado correctamente`)
            return nuevo
          } catch (error) {
            notificar('error', 'No se pudo crear el insumo', error.message)
            return null
          }
        }}
      />

      <DetalleCompraModal open={modal.tipo === 'ver'} compra={compraActiva} proveedores={c.catalogos.proveedores} onClose={cerrar} />

      <CambiarEstadoModal open={modal.tipo === 'estado'} compra={compraActiva} onClose={cerrar} onSeleccionar={cambiarEstado} />

      <ExportarComprasModal open={exportarAbierto} onClose={() => setExportarAbierto(false)} onExportar={exportar} />
    </Box>
  )
}
