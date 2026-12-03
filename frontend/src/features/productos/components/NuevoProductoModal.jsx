import { useState } from 'react'
import {
  Typography,
  useTheme,
  Stack,
} from '@mui/material'
import { IconCheck } from '@tabler/icons-react'
// Botón estándar del panel
import { Button, Modal } from '@shared/ui'
// Bloque de campos compartido por los formularios de producto
import CamposProducto from './formulario/CamposProducto'
// Hook de validación del formulario de producto
import { useValidacionProducto } from '../hooks/useValidacionProducto'

const VALORES_INICIALES = {
  nombre: '',
  categoria: '',
  tipo: 'TERMINADO',
  esVendible: true,
  precioVenta: '',
  stockActual: '',
  stockMinimo: '',
  cantMinimaProduccion: '1',
  cantMaximaProduccion: '100',
  imagen: '',
  activo: true,
  unidadMedida: 'und',
  requiereProduccion: true,
  tiempoProduccion: '',
  produccionAutomatica: false,
  horariosProduccion: [],
}

export default function NuevoProductoModal({
  open,
  onClose,
  onGuardar,
}) {
  const theme = useTheme()
  const {
    valores: formulario,
    cambiar,
    touched,
    tocar,
    validar,
    reiniciar,
  } = useValidacionProducto(VALORES_INICIALES)
  const [errorServidor, setErrorServidor] = useState(null)
  const [guardando, setGuardando] = useState(false)

  const handleChange = (campo) => (e) => {
    const { value } = e.target
    cambiar(campo, value)
    tocar(campo)
  }

  const handleNumber = (campo) => (e) => {
    const { value } = e.target
    if (value === '' || /^-?\d*\.?\d*$/.test(value)) {
      cambiar(campo, value)
    }
    tocar(campo)
  }

  const handleSwitch = (e, checked) => {
    cambiar('activo', checked ?? e.target.checked)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorServidor(null)
    const errores = validar()
    if (Object.keys(errores).length > 0) {
      Object.keys(formulario).forEach((campo) => tocar(campo))
      return
    }
    setGuardando(true)
    try {
      // Un Terminado siempre es vendible; si el producto no es vendible, no lleva precio
      const esVendible = formulario.tipo === 'TERMINADO' ? true : Boolean(formulario.esVendible)
      const datos = {
        ...formulario,
        esVendible,
        precioVenta: esVendible ? Number(formulario.precioVenta) || 0 : 0,
        stockActual: Number(formulario.stockActual) || 0,
        stockMinimo: Number(formulario.stockMinimo) || 0,
        cantMinimaProduccion: Number(formulario.cantMinimaProduccion) || 1,
        cantMaximaProduccion: Number(formulario.cantMaximaProduccion) || 1,
        tiempoProduccion: formulario.requiereProduccion ? Number(formulario.tiempoProduccion) || null : null,
        produccionAutomatica: Boolean(formulario.requiereProduccion && formulario.produccionAutomatica),
        horariosProduccion:
          formulario.requiereProduccion && formulario.produccionAutomatica ? formulario.horariosProduccion : [],
      }
      await onGuardar(datos)
    } catch (err) {
      setErrorServidor(err.message || 'Error al guardar el producto')
    } finally {
      setGuardando(false)
    }
  }

  const handleClose = () => {
    reiniciar()
    setErrorServidor(null)
    onClose()
  }

  return (
    <Modal open={open} onClose={handleClose} title="Nuevo Producto" size="lg" showDivider>
      <form onSubmit={handleSubmit}>
        {errorServidor && (
          <Typography
            variant="body2"
            sx={{
              color: theme.palette.error.main,
              mb: 2,
              backgroundColor: theme.palette.error.light,
              p: 1,
              borderRadius: 1,
            }}
          >
            {errorServidor}
          </Typography>
        )}
        <Typography
          variant="body1"
          sx={{
            color: theme.palette.text.secondary,
            mb: 3,
          }}
        >
          Completa los campos para registrar un nuevo producto
        </Typography>

        <CamposProducto
          modo="crear"
          formulario={formulario}
          handleChange={handleChange}
          handleNumber={handleNumber}
          handleSwitch={handleSwitch}
          errores={validar()}
          touched={touched}
          tocar={tocar}
        />
        <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'flex-end', mt: 3 }}>
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            leftIcon={<IconCheck size={16} />}
            disabled={guardando}
          >
            {guardando ? 'Guardando...' : 'Guardar Producto'}
          </Button>
        </Stack>
      </form>
    </Modal>
  )
}
