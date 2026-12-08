// Categorías en el backend (/api/categorias). Traduce entre la API y lo que usan las pantallas:
//   API:      { id, nombre, tipo: 'producto'|'insumo'|'ambos', activa, urlImagen, productos, insumos }
//   Pantalla: { id, nombre, tipo: 'Producto'|'Insumo'|'Ambos', estado: 'Activa'|'Inactiva',
//               urlImagen, productosCount, insumosCount }
import { http } from '@shared/api/http'

const TIPO_A_PANTALLA = { producto: 'Producto', insumo: 'Insumo', ambos: 'Ambos' }
const tipoAApi = (tipo) => String(tipo).toLowerCase()

const aPantalla = (c) => ({
  id: c.id,
  nombre: c.nombre,
  tipo: TIPO_A_PANTALLA[c.tipo] ?? c.tipo,
  estado: c.activa ? 'Activa' : 'Inactiva',
  urlImagen: c.urlImagen ?? '',
  productosCount: c.productos,
  insumosCount: c.insumos,
})

// Las de Insumo no llevan imagen: se envía null
const aApi = ({ nombre, tipo, estado, urlImagen }) => ({
  ...(nombre !== undefined && { nombre }),
  ...(tipo !== undefined && { tipo: tipoAApi(tipo) }),
  ...(estado !== undefined && { activa: estado === 'Activa' }),
  ...(urlImagen !== undefined && { urlImagen: tipo === 'Insumo' || !urlImagen ? null : urlImagen }),
})

export const categoriasApi = {
  listar: async () => (await http.get('/categorias')).map(aPantalla),
  crear: async (datos) => aPantalla(await http.post('/categorias', aApi(datos))),
  editar: async (id, cambios) => aPantalla(await http.put(`/categorias/${id}`, aApi(cambios))),
  cambiarEstado: async (id, estado) =>
    aPantalla(await http.patch(`/categorias/${id}/estado`, { activa: estado === 'Activa' })),
  eliminar: (id) => http.delete(`/categorias/${id}`),
}
