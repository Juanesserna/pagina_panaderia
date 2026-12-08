import { Modal } from '@shared/ui'
import { useFormularioCategoria } from '../hooks/useFormularioCategoria'
import FormularioCategoria from './formulario/FormularioCategoria'

export default function NuevaCategoriaModal({ open, onClose, onSubmit, guardando }) {
  const { valores, cambiar, reiniciar, validar, tocarUrl } = useFormularioCategoria()
  const { esValido, errorUrl, errorDuplicado } = validar()

  const handleSubmit = async (e) => {
    e.preventDefault()
    const validacion = validar()
    if (!validacion.esValido) {
      tocarUrl()
      return
    }
    // El modal se cierra desde la página solo si el backend guardó.
    const ok = await onSubmit({
      nombre: valores.nombre.trim(),
      tipo: valores.tipo,
      estado: valores.estado,
      urlImagen: valores.urlImagen.trim(),
    })
    if (ok) reiniciar()
  }

  return (
    <Modal open={open} onClose={onClose} title="Nueva categoría" size="md" showDivider>
      <FormularioCategoria
        valores={valores}
        onCambio={cambiar}
        onSubmit={handleSubmit}
        onCancelar={onClose}
        textoGuardar="Crear categoría"
        esValido={esValido && !guardando}
        guardando={guardando}
        errorUrl={errorUrl}
        errorDuplicado={errorDuplicado}
        onTocarUrl={tocarUrl}
      />
    </Modal>
  )
}
