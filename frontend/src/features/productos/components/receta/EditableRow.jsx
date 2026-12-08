import { useState } from 'react'
import { UNIDADES_FICHA, unidadFicha } from '@shared/utils/unidades'
import {
  Box,
  IconButton,
  MenuItem,
  TableCell,
  TableRow,
  TextField,
  useTheme,
} from '@mui/material'
import { IconCheck, IconX } from '@tabler/icons-react'
import { CELL_SX } from '../comunes/tablaEstilos'
import { inputSx } from '../formulario/estilos'
import SelectorReceta from './SelectorReceta'

// MUI puede entregar el elemento hijo en vez del valor: toma el valor real
const valorSeleccionado = (value) =>
  value && typeof value === 'object' && 'props' in value ? value.props.value : value

// Fila editable: sirve para agregar un insumo nuevo o editar uno existente.
// "insumosUsados" son los ids de insumos que ya están en la receta (no se pueden repetir).
export default function EditableRow({
  fila,
  onChange,
  onConfirm,
  onCancel,
  insumosCatalogo,
  productosCatalogo,
  unidadesMedida,
  loading,
  showActions,
  isNew,
  insumosUsados = [],
}) {
  const theme = useTheme()
  // La cantidad solo muestra error después de salir del campo
  const [cantidadTocada, setCantidadTocada] = useState(false)

  // Según el origen, el catálogo es de insumos o de productos intermedios
  const catalogo = fila.origen === 'PRODUCTO' ? productosCatalogo : insumosCatalogo

  // Al cambiar el origen limpia la selección para evitar referencias inválidas
  const handleOrigenChange = (e) => {
    const origen = e.target.value
    onChange('origen', origen)
    onChange('insumoId', '')
    onChange('insumoNombre', '')
  }

  // Unidad de la ficha para un componente: la ficha es por unidad de producto, así que
  // un insumo en kg se escribe en g, uno en L en ml y uno en und en und.
  const unidadDeFicha = (componente) => {
    const unidadComponente =
      unidadesMedida.find((u) => String(u.id) === String(componente?.idUnidadMedida))?.abreviatura ??
      componente?.unidadMedida
    return unidadesMedida.find((u) => u.abreviatura === unidadFicha(unidadComponente))
  }

  // Al elegir un insumo guarda su id y nombre, y pone la unidad de la ficha (g, ml o und)
  const handleInsumoChange = (event, value) => {
    const insumoId = String(valorSeleccionado(value))
    const insumoSeleccionado = catalogo.find((i) => String(i.id) === insumoId)
    if (!insumoSeleccionado) {
      onChange('insumoId', '')
      onChange('insumoNombre', '')
      return
    }
    onChange('insumoId', insumoSeleccionado.id)
    onChange('insumoNombre', insumoSeleccionado.nombre)
    const unidad = unidadDeFicha(insumoSeleccionado)
    if (unidad) {
      onChange('unidadId', String(unidad.id))
      onChange('unidadNombre', unidad.abreviatura)
    }
  }

  // Al elegir una unidad guarda su id y su abreviatura
  const handleUnidadChange = (event, value) => {
    const unidadId = String(valorSeleccionado(value))
    const unidad = unidadesMedida.find((u) => String(u.id) === unidadId)
    if (unidad) {
      onChange('unidadId', String(unidad.id))
      onChange('unidadNombre', unidad.abreviatura)
    }
  }

  // Solo acepta vacío o un número positivo (sin signo negativo)
  const handleCantidadChange = (e) => {
    const { value } = e.target
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      onChange('cantidad', value)
    }
  }

  const cantidadValida = Number(fila.cantidad) > 0
  // Clave del componente de esta fila: origen + id (INSUMO-15 y PRODUCTO-15 son distintos)
  const claveFila = `${fila.origen ?? 'INSUMO'}:${fila.insumoId}`
  const esDuplicado = insumosUsados.includes(claveFila)
  // La fila es válida si hay insumo (no repetido), unidad y una cantidad mayor que cero
  const isValid =
    Boolean(fila.insumoId) && Boolean(fila.unidadId) && cantidadValida && !esDuplicado
  const mostrarErrorCantidad = Boolean(fila.unidadId) && cantidadTocada && !cantidadValida

  const opcionesInsumo = catalogo.map((i) => ({
    value: String(i.id),
    etiqueta: i.nombre,
    disabled: insumosUsados.includes(`${fila.origen ?? 'INSUMO'}:${i.id}`),
  }))
  // Si el insumo de la fila ya no está activo, se muestra igual para no dejar el selector vacío
  if (
    !loading &&
    fila.insumoId &&
    !opcionesInsumo.some((o) => o.value === String(fila.insumoId))
  ) {
    opcionesInsumo.unshift({
      value: String(fila.insumoId),
      etiqueta: `${fila.insumoNombre || fila.insumoId} (inactivo)`,
      disabled: false,
    })
  }
  // Solo g, ml o und; con un componente elegido, solo la que le corresponde
  const componenteFila = catalogo.find((i) => String(i.id) === String(fila.insumoId))
  const unidadEsperada = componenteFila ? unidadDeFicha(componenteFila)?.abreviatura : null
  const opcionesUnidad = unidadesMedida
    .filter((u) => UNIDADES_FICHA.includes(u.abreviatura))
    .map((u) => ({
      value: String(u.id),
      etiqueta: `${u.nombre} (${u.abreviatura})`,
      disabled: Boolean(unidadEsperada) && u.abreviatura !== unidadEsperada,
    }))

  return (
    <TableRow sx={{ backgroundColor: theme.palette.background.paper }}>
      {/* Origen del componente (insumo o producto intermedio) */}
      <TableCell sx={CELL_SX}>
        <TextField
          select
          fullWidth
          size="small"
          variant="outlined"
          value={fila.origen || 'INSUMO'}
          onChange={handleOrigenChange}
          disabled={loading}
          sx={inputSx(theme)}
        >
          <MenuItem value="INSUMO">Insumo</MenuItem>
          <MenuItem value="PRODUCTO">Producto Intermedio</MenuItem>
        </TextField>
      </TableCell>
      {/* Selector de insumo (los ya usados salen deshabilitados) */}
      <TableCell sx={CELL_SX}>
        <SelectorReceta
          valor={String(fila.insumoId || '')}
          onChange={handleInsumoChange}
          opciones={opcionesInsumo}
          placeholder="Seleccionar insumo"
          minWidth={200}
          disabled={loading}
          cargando={loading}
        />
      </TableCell>
      {/* Selector de unidad de medida (va antes que la cantidad) */}
      <TableCell sx={CELL_SX}>
        <SelectorReceta
          valor={String(fila.unidadId || '')}
          onChange={handleUnidadChange}
          opciones={opcionesUnidad}
          placeholder="Unidad"
          minWidth={120}
          disabled={loading}
        />
      </TableCell>
      {/* Cantidad alineada a la derecha; se habilita al elegir la unidad */}
      <TableCell sx={{ ...CELL_SX, textAlign: 'right' }}>
        <TextField
          size="small"
          type="number"
          value={fila.cantidad || ''}
          onChange={handleCantidadChange}
          onBlur={() => setCantidadTocada(true)}
          variant="outlined"
          disabled={!fila.unidadId}
          title={fila.unidadId ? undefined : 'Elige primero la unidad'}
          placeholder={fila.unidadId ? '0' : '—'}
          error={mostrarErrorCantidad}
          helperText={mostrarErrorCantidad ? 'Debe ser mayor a 0' : ' '}
          slotProps={{ htmlInput: { inputMode: 'decimal', min: 0.01, step: '0.01', 'aria-label': 'Cantidad' } }}
          sx={{
            width: '100%',
            '& .MuiInputBase-input': { textAlign: 'right' },
          }}
        />
      </TableCell>
      {/* Acciones: confirmar y cancelar */}
      {showActions && (
        <TableCell sx={{ ...CELL_SX, textAlign: 'right' }}>
          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
            <IconButton
              size="small"
              onClick={onConfirm}
              disabled={!isValid || loading}
              sx={{
                color: theme.palette.success.main,
                '&:hover': { bgcolor: theme.palette.success.light },
              }}
              aria-label={isNew ? 'Agregar' : 'Confirmar'}
            >
              <IconCheck size={18} />
            </IconButton>
            <IconButton
              size="small"
              onClick={onCancel}
              sx={{
                color: theme.palette.text.secondary,
                '&:hover': { bgcolor: theme.palette.action.hover },
              }}
              aria-label="Cancelar"
            >
              <IconX size={18} />
            </IconButton>
          </Box>
        </TableCell>
      )}
    </TableRow>
  )
}
