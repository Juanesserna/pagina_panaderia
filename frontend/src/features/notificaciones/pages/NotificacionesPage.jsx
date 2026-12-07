import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Divider, Stack, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { IconBellRinging, IconChecks, IconFilter } from '@tabler/icons-react'
import { Button, KPICard, Pagination, SearchInput, Select } from '@shared/ui'
import { useBandejaNotificaciones } from '../hooks/useBandejaNotificaciones'
import { NotificacionesTable } from '../components/NotificacionesTable'
import { PAGE_SIZE, estadoLecturaOptions, moduloOptions, tipoOptions } from '../constants/notificaciones.constants'
import { contarFiltrosActivos, destinoDe, filtrarNotificaciones, ordenarPorFecha } from '../utils/notificacionesHelpers'

const FILTROS_VACIOS = { tipo: '', modulo: '', lectura: '' }

// Etiqueta + control del panel de filtros (igual que en los demás módulos)
function CampoFiltro({ label, children }) {
  return (
    <Box sx={{ flex: '1 1 180px', minWidth: 150, maxWidth: 260, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Typography variant="overline" component="div">
        {label}
      </Typography>
      {children}
    </Box>
  )
}

// Historial de notificaciones: todas las que llegaron, también las que ya se leyeron o se cerraron en la campana.
export default function NotificacionesPage() {
  const navigate = useNavigate()
  const { notificaciones, noLeidas, marcarLeida, marcarTodasLeidas } = useBandejaNotificaciones()
  const [busqueda, setBusqueda] = useState('')
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [showFiltros, setShowFiltros] = useState(false)
  const [page, setPage] = useState(1)
  // Orden por fecha de generación: más recientes primero
  const [sortDir, setSortDir] = useState('desc')

  const filtradas = useMemo(
    () => ordenarPorFecha(filtrarNotificaciones(notificaciones, { busqueda, ...filtros }), sortDir),
    [notificaciones, busqueda, filtros, sortDir]
  )
  const paginaActual = Math.min(page, Math.max(1, Math.ceil(filtradas.length / PAGE_SIZE)))
  const visibles = filtradas.slice((paginaActual - 1) * PAGE_SIZE, paginaActual * PAGE_SIZE)
  const filtrosActivosCount = contarFiltrosActivos(filtros)
  const hayFiltros = filtrosActivosCount > 0

  const setFiltro = (campo) => (e) => {
    setFiltros((prev) => ({ ...prev, [campo]: e.target.value }))
    setPage(1)
  }

  // Abre el registro asociado (el insumo, el producto, la venta o la orden) en su módulo
  const verRegistro = (n) => {
    marcarLeida(n.id)
    const { ruta, abrirId } = destinoDe(n)
    if (ruta) navigate(ruta, { state: { abrirId } })
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Mismo tamaño que las tarjetas de los demás módulos (una de tres columnas) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(220px, 1fr))' }, gap: 2 }}>
        <KPICard title="Sin leer" value={noLeidas} icon={<IconBellRinging size={16} />} variant="warning" />
      </Box>

      <Box sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider' }}>
        {/* Barra: título, buscador, filtrar y marcar todas */}
        <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', px: 2.5, py: 2 }}>
          <Typography variant="h6" sx={{ mr: 'auto' }}>
            Historial de notificaciones
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.25 }}>
            <SearchInput
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setPage(1)
              }}
              placeholder="Buscar notificación…"
            />
            <Button
              variant={hayFiltros ? 'primary' : 'secondary'}
              size="toolbar"
              leftIcon={<IconFilter size={13} />}
              onClick={() => setShowFiltros((v) => !v)}
            >
              Filtrar
              {hayFiltros && (
                <Box
                  component="span"
                  sx={{
                    ml: 0.75,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: 16,
                    width: 16,
                    borderRadius: '50%',
                    typography: 'overline',
                    bgcolor: (t) => alpha(t.palette.common.white, 0.3),
                    color: 'inherit',
                  }}
                >
                  {filtrosActivosCount}
                </Box>
              )}
            </Button>
            <Button
              variant="secondary"
              size="toolbar"
              leftIcon={<IconChecks size={13} />}
              onClick={marcarTodasLeidas}
              disabled={noLeidas === 0}
              title="Marcar todas las notificaciones como leídas"
            >
              Marcar leídas
            </Button>
          </Box>
        </Stack>

        <Divider />

        {/* Panel de filtros desplegable */}
        {showFiltros && (
          <Stack
            direction="row"
            sx={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 2.5, px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}
          >
            <CampoFiltro label="Tipo">
              <Select options={tipoOptions} value={filtros.tipo} onChange={setFiltro('tipo')} />
            </CampoFiltro>
            <CampoFiltro label="Módulo">
              <Select options={moduloOptions} value={filtros.modulo} onChange={setFiltro('modulo')} />
            </CampoFiltro>
            <CampoFiltro label="Estado">
              <Select options={estadoLecturaOptions} value={filtros.lectura} onChange={setFiltro('lectura')} />
            </CampoFiltro>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFiltros(FILTROS_VACIOS)
                setPage(1)
              }}
            >
              Limpiar filtros
            </Button>
          </Stack>
        )}

        <NotificacionesTable
          rows={visibles}
          sortKey="fecha"
          sortDir={sortDir}
          onSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          onCambiarLectura={(n) => marcarLeida(n.id, !n.leida)}
          onVer={verRegistro}
        />

        <Box sx={{ px: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
          <Pagination page={paginaActual} total={filtradas.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </Box>
      </Box>
    </Box>
  )
}
