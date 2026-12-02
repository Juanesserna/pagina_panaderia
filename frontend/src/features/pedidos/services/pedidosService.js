import { crearAlmacen } from '@shared/utils/crearAlmacen'
import {
  catalogoClientes,
  catalogoPanaderia,
  usuarioAutenticado,
} from '@features/ventas/mocks/ventasMockData'
import { initialPedidos } from '../data/pedidosMockData'

// Los pedidos viven en un almacén para no perder los cambios al pasar a Producción y volver.
const almacen = crearAlmacen(initialPedidos)

export const pedidosService = {
  ...almacen,
  listarClientes: () => catalogoClientes,
  listarProductos: () => catalogoPanaderia,
  obtenerUsuarioActual: () => usuarioAutenticado,

  // Combina lo que responde el backend con lo local: el backend aún no guarda la fecha de entrega
  // ni devuelve los productos en el listado, y los pedidos nuevos solo existen aquí.
  combinarConServidor: (remotos) => {
    almacen.actualizar((locales) => {
      const idsRemotos = new Set(remotos.map((p) => p.id))
      return [
        ...locales.filter((p) => !idsRemotos.has(p.id)),
        ...remotos.map((p) => ({ ...locales.find((l) => l.id === p.id), ...p, enServidor: true })),
      ]
    })
  },
}
