// Proveedores en el backend (/api/proveedores). Traduce entre la API y lo que usan las pantallas:
//   API:      { id, nombre, nit, nombreContacto, telefono, email, direccion, activo, compras }
//   Pantalla: { id, nombre, nit, nombreContacto, telefono, email, direccion, estado (true/false), compras }
// Si algo falla lanza un ApiError con el mensaje del servidor (ej: "El NIT ... ya está registrado").
import { http } from '@shared/api/http'

const aPantalla = ({ activo, ...p }) => ({ ...p, estado: activo })

const aApi = (data) => ({
  nombre: data.nombre,
  nit: data.nit,
  nombreContacto: data.nombreContacto,
  telefono: data.telefono,
  email: data.email,
  direccion: data.direccion,
  activo: Boolean(data.estado),
})

export async function fetchProveedores() {
  return (await http.get('/proveedores')).map(aPantalla)
}

export async function createProveedor(data) {
  return aPantalla(await http.post('/proveedores', aApi(data)))
}

export async function updateProveedor(id, data) {
  return aPantalla(await http.put(`/proveedores/${id}`, aApi(data)))
}

export function deleteProveedor(id) {
  return http.delete(`/proveedores/${id}`)
}

export async function changeEstadoProveedor(id, nuevoEstado) {
  return aPantalla(await http.patch(`/proveedores/${id}/estado`, { activo: Boolean(nuevoEstado) }))
}
