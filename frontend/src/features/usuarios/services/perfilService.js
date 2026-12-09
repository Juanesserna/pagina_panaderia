// Mi perfil (fase 4.9a): la cuenta de la sesión, contra el backend.
//   La cuenta se lee al entrar (authService.cargarSesion). PUT /auth/me (correo y celular) · PUT /auth/me/password
import { http } from '@shared/api/http'
import { actualizarUsuarioSesion } from '@features/auth/services/authService'
import { ErrorUsuario } from './usuariosService'

// Los errores del backend llegan con el campo que falló, para marcarlo en el formulario
async function conErrores(promesa) {
  try {
    return await promesa
  } catch (error) {
    throw new ErrorUsuario(error.message, error.details?.campo)
  }
}

export async function updatePerfil(data) {
  const perfil = await conErrores(http.put('/auth/me', data))
  actualizarUsuarioSesion(perfil)
  return { ...perfil, permisos: undefined }
}

export async function cambiarPassword({ actual, nueva }) {
  await conErrores(http.put('/auth/me/password', { actual, nueva }))
}
