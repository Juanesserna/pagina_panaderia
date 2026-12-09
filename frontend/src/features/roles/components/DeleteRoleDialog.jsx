import { useRef, useState } from 'react'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import { motivoBloqueoEliminar } from '../services/rolesService'

export default function DeleteRoleDialog({ open, rol, onClose, onEliminar }) {
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const ejecutando = useRef(false)

  if (!rol) return null
  const motivoBloqueo = motivoBloqueoEliminar(rol)

  // El error se limpia al cerrar: la próxima vez el diálogo abre sin mensajes viejos
  function cerrar() {
    setErrorText('')
    onClose()
  }

  async function confirmar() {
    if (!open || ejecutando.current || motivoBloqueo) return
    ejecutando.current = true
    setLoading(true)
    setErrorText('')
    try {
      await onEliminar(rol.id)
      cerrar()
    } catch (error) {
      setErrorText(error.message || 'No se pudo eliminar el rol.')
    } finally {
      ejecutando.current = false
      setLoading(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onClose={() => { if (!ejecutando.current) cerrar() }}
      onConfirm={confirmar}
      title={motivoBloqueo ? 'Eliminación no permitida' : '¿Eliminar rol?'}
      description={
        <>
          Estás a punto de eliminar este rol del sistema.
          <br />
          <strong>{rol.nombre}</strong> · Usuarios asociados: {rol.usuariosAsignados ?? 'Sin confirmar'}
          <br />
          {motivoBloqueo || 'La eliminación del rol y sus asignaciones de privilegios es permanente.'}
        </>
      }
      variant={motivoBloqueo ? 'warning' : 'delete'}
      confirmColor="error"
      confirmText="Eliminar rol"
      cancelText={motivoBloqueo ? 'Cerrar' : 'Cancelar'}
      showConfirm={!motivoBloqueo}
      loading={loading}
      loadingText="Eliminando..."
      errorText={errorText}
    />
  )
}
