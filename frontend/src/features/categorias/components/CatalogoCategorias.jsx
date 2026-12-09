import { useState } from 'react'
import { Box, Divider, Typography } from '@mui/material'
import { IconPlus, IconFilter } from '@tabler/icons-react'
import { Button, SearchInput } from '@shared/ui'
import CampoFiltro from './filtros/CampoFiltro'
import {
  OPCIONES_TIPO_FILTRO,
  OPCIONES_ESTADO_FILTRO,
  FILTRO_TODOS_TIPOS,
  FILTRO_TODAS_ESTADOS,
} from './comunes/opcionesCategoria'

export default function CatalogoCategorias({
  onBuscar,
  onNuevoClick,
  valorBusqueda = '',
  filtros,
  onFiltrosChange,
}) {
  const [mostrarFiltros, setMostrarFiltros] = useState(false)

  const handleFiltrarClick = () => {
    setMostrarFiltros((prev) => !prev)
  }

  // Aplica el filtro al elegir una opción, conservando el otro filtro
  const cambiarFiltro = (campo) => (e) => {
    onFiltrosChange?.({ ...filtros, [campo]: e.target.value })
  }

  return (
    <Box sx={{ width: '100%' }}>
      <Box
        sx={{
          p: 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Typography variant="h5" component="p">
          Categorías
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <SearchInput
            placeholder="Buscar categoría..."
            value={valorBusqueda}
            onChange={onBuscar}
          />
          {onNuevoClick && (
            <Button size="toolbar" leftIcon={<IconPlus size={16} />} onClick={onNuevoClick}>
              Nueva categoría
            </Button>
          )}
          <Button
            variant="secondary"
            size="toolbar"
            leftIcon={<IconFilter size={16} />}
            onClick={handleFiltrarClick}
          >
            Filtrar
          </Button>
        </Box>
      </Box>
      <Divider />

      {mostrarFiltros && (
        <Box
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            flexWrap: 'wrap',
            backgroundColor: 'background.default',
          }}
        >
          <CampoFiltro
            etiqueta="Tipo"
            opciones={OPCIONES_TIPO_FILTRO}
            value={filtros?.tipo ?? FILTRO_TODOS_TIPOS}
            onChange={cambiarFiltro('tipo')}
            minWidth={220}
          />
          <CampoFiltro
            etiqueta="Estado"
            opciones={OPCIONES_ESTADO_FILTRO}
            value={filtros?.estado ?? FILTRO_TODAS_ESTADOS}
            onChange={cambiarFiltro('estado')}
            minWidth={200}
          />
        </Box>
      )}
    </Box>
  )
}
