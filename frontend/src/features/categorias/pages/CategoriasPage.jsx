import { Box, Card, Stack, Typography } from '@mui/material'
import { Button, Pagination } from '@shared/ui'
import { NotificacionesContainer, useNotificaciones } from '@shared/notifications'
import { usePuede } from '@features/auth/services/authService'
import CatalogoCategorias from '../components/CatalogoCategorias'
import CategoriasTable from '../components/CategoriasTable'
import ResumenCategorias from '../components/ResumenCategorias'
import ModalesCategorias from '../components/ModalesCategorias'
import { useCategorias } from '../hooks/useCategorias'
import { useGestionCategorias } from '../hooks/useGestionCategorias'

export default function CategoriasPage() {
  const puedeCategorias = usePuede('Categorías')
  const {
    categorias,
    allCategorias,
    cargando,
    error,
    recargar,
    searchTerm,
    handleSearch,
    filtros,
    aplicarFiltros,
    limpiarFiltros,
    paginaActual,
    totalRegistros,
    porPagina,
    handlePageChange,
    crear,
    editar,
    cambiarEstado,
    eliminar,
  } = useCategorias()
  const { notificaciones, mostrarNotificacion, cerrarNotificacion } = useNotificaciones()

  const gestion = useGestionCategorias({
    allCategorias,
    crear,
    editar,
    cambiarEstado,
    eliminar,
    notificar: mostrarNotificacion,
  })

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        backgroundColor: 'background.paper',
        minHeight: '100vh',
        margin: '-16px',
        padding: '16px',
        width: 'calc(100% + 32px)',
        boxSizing: 'border-box',
      }}
    >
      <ResumenCategorias categorias={allCategorias} />

      <Card
        variant="outlined"
        sx={{
          borderRadius: 3,
          borderColor: 'divider',
          backgroundColor: 'background.paper',
          overflow: 'hidden',
        }}
      >
        <CatalogoCategorias
          valorBusqueda={searchTerm}
          onBuscar={handleSearch}
          onNuevoClick={puedeCategorias('Crear') ? gestion.abrirNueva : undefined}
          filtros={filtros}
          onFiltrosChange={aplicarFiltros}
        />

        {cargando || error ? (
          <Stack spacing={1.5} sx={{ alignItems: 'center', py: 6, px: 2, textAlign: 'center' }}>
            <Typography variant="body2" color={error ? 'error' : 'text.secondary'}>
              {cargando ? 'Cargando categorías...' : `No se pudieron cargar las categorías: ${error}`}
            </Typography>
            {error && !cargando && (
              <Button variant="secondary" size="sm" onClick={recargar}>
                Reintentar
              </Button>
            )}
          </Stack>
        ) : (
        <CategoriasTable
          categorias={categorias}
          totalCategorias={allCategorias.length}
          onCambiarEstado={puedeCategorias('Cambiar estado') ? gestion.abrirCambioEstado : undefined}
          onEditar={puedeCategorias('Editar') ? gestion.abrirEditar : undefined}
          onEliminar={puedeCategorias('Eliminar') ? gestion.abrirEliminar : undefined}
          onCrear={puedeCategorias('Crear') ? gestion.abrirNueva : undefined}
          onLimpiarFiltros={limpiarFiltros}
        />
        )}

        <Pagination
          page={paginaActual}
          total={totalRegistros}
          pageSize={porPagina}
          onPageChange={handlePageChange}
        />
      </Card>

      <ModalesCategorias gestion={gestion} />
      <NotificacionesContainer notificaciones={notificaciones} onClose={cerrarNotificacion} />
    </Box>
  )
}
