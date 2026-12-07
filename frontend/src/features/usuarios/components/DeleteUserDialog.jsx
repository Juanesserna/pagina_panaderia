import { useRef, useState } from 'react'
import ConfirmDialog from '@shared/components/ConfirmDialog'
import { motivoBloqueoEstadoUsuario } from '../services/usuariosService'

export default function CambiarEstadoUsuarioDialog({ open, usuario, onClose, onCambiarEstado }) {
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const ejecutando = useRef(false)

  if (!usuario) return null

  const motivo = motivoBloqueoEstadoUsuario(usuario)
  const activo = usuario.estado === 'Activo'
  const accion = activo ? 'Desactivar' : 'Reactivar'

  async function confirmar() {
    if (!open || ejecutando.current || motivo) return
    ejecutando.current = true
    setLoading(true)
    setErrorText('')
    try {
      await onCambiarEstado(usuario.id, usuario.estado)
    } catch (error) {
      setErrorText(error.message || 'No se pudo cambiar el estado de la cuenta.')
    } finally {
      ejecutando.current = false
      setLoading(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onClose={() => { if (!ejecutando.current) onClose() }}
      onConfirm={confirmar}
      title={motivo ? 'Cambio de estado no permitido' : activo ? '¿Desactivar cuenta?' : '¿Reactivar cuenta?'}
      description={
        <>
          {!motivo && <>Estás a punto de cambiar el estado de la cuenta a {activo ? 'Inactivo' : 'Activo'}.<br /></>}
          <strong>{usuario.nombre || usuario.email}</strong>
          <br />
          {motivo || (activo
            ? 'La cuenta perderá el acceso al sistema.'
            : 'La cuenta recuperará el acceso según los privilegios de su rol vigente.')}
        </>
      }
      variant={motivo ? 'warning' : activo ? 'deactivate' : 'activate'}
      confirmColor={activo ? 'warning' : 'primary'}
      confirmText={accion}
      cancelText={motivo ? 'Cerrar' : 'Cancelar'}
      showConfirm={!motivo}
      loading={loading}
      errorText={errorText}
    />
  )
}
