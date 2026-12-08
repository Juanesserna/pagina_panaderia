import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { prepararCliente } from '../../domain/clientes/Cliente.js'

// Casos de uso de Clientes (lo que necesitan Ventas y Pedidos). El repositorio cumple:
//   buscar({ texto, limite }) · buscarPorId(id) · buscarPorDocumento(tipo, numero) · generico() · crear(datos)
// Cada cliente: { id, nombre, tipoDocumento, numeroDocumento, generico }
export function crearCasosClientes({ clienteRepository: repo }) {
  return {
    // Por nombre o documento; el genérico siempre va primero
    buscar: ({ buscar = '', limite = 20 } = {}) => repo.buscar({ texto: buscar.trim(), limite }),

    async obtener(id) {
      const cliente = await repo.buscarPorId(id)
      if (!cliente) throw new NotFoundError(`El cliente ${id} no existe`)
      return cliente
    },

    async crear(datos) {
      const cliente = prepararCliente(datos)
      const existente = await repo.buscarPorDocumento(cliente.tipoDocumento, cliente.numeroDocumento)
      if (existente) {
        throw new ConflictError(`Ya existe el cliente ${cliente.tipoDocumento} ${cliente.numeroDocumento}: ${existente.nombre}.`)
      }
      return repo.buscarPorId(await repo.crear(cliente))
    },
  }
}
