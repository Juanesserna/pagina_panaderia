// Insumos en el backend (/api/insumos). Traduce entre la API y lo que usan las pantallas:
//   API:      { id, nombre, idCategoria, categoria, idUnidadMedida, unidad, stockMinimo, stockActual,
//               costoMaximo, activo, compras, recetas, lotes }
//   Pantalla: lo mismo, pero con estado (true/false) en lugar de activo.
// El stock, el costo máximo y los lotes salen de las compras: aquí solo se leen.
// Si algo falla lanza un ApiError con el mensaje del servidor.
import { http } from '@shared/api/http'

// Unidades en las que se maneja el stock; g y ml solo se usan en las recetas
const UNIDADES_STOCK = ['kg', 'L', 'und']
const TIPOS_CATEGORIA_INSUMO = ['insumo', 'ambos']

const aPantalla = ({ activo, ...insumo }) => ({ ...insumo, estado: activo })

const aApi = (data) => ({
  nombre: String(data.nombre).trim(),
  idCategoria: Number(data.idCategoria),
  idUnidadMedida: Number(data.idUnidadMedida),
  stockMinimo: Number(data.stockMinimo) || 0,
  activo: Boolean(data.estado),
})

export async function fetchInsumos() {
  return (await http.get('/insumos')).map(aPantalla)
}

export async function createInsumo(data) {
  return aPantalla(await http.post('/insumos', aApi(data)))
}

export async function updateInsumo(id, data) {
  return aPantalla(await http.put(`/insumos/${id}`, aApi(data)))
}

export function deleteInsumo(id) {
  return http.delete(`/insumos/${id}`)
}

export async function changeEstadoInsumo(id, nuevoEstado) {
  return aPantalla(await http.patch(`/insumos/${id}/estado`, { activo: Boolean(nuevoEstado) }))
}

// Categorías de insumos (tipo Insumo o Ambos, con su estado) y unidades de stock.
// Se piden una vez por sesión de la página: casi no cambian.
let catalogos = null
export function fetchCatalogosInsumo() {
  catalogos ??= Promise.all([http.get('/categorias'), http.get('/catalogos/unidades')])
    .then(([categorias, unidades]) => ({
      categorias: categorias
        .filter((c) => TIPOS_CATEGORIA_INSUMO.includes(c.tipo))
        .map((c) => ({ id: c.id, nombre: c.nombre, activa: c.activa })),
      unidadesStock: unidades.filter((u) => UNIDADES_STOCK.includes(u.abreviatura)),
    }))
    .catch((err) => {
      catalogos = null // si falló, se vuelve a intentar la próxima vez
      throw err
    })
  return catalogos
}
