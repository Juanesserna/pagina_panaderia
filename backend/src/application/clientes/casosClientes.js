import { ConflictError, NotFoundError } from '../../domain/shared/errors.js'
import { prepararCliente } from '../../domain/clientes/Cliente.js'

// Casos de uso de Clientes (pantalla de Clientes, y búsqueda y alta desde Ventas y Pedidos).
// El repositorio cumple:
//   buscar({ texto, limite }) · listar() · buscarPorId(id) · buscarPorDocumento(tipo, numero)
//   · generico() · crear(datos) · actualizar(id, datos)
// Cada cliente: { id, nombre, tipoDocumento, numeroDocumento, generico, idUsuario }
export function crearCasosClientes({ clienteRepository: repo }) {
  const obtener = async (id) => {
    const cliente = await repo.buscarPorId(id)
    if (!cliente) throw new NotFoundError(`El cliente ${id} no existe`)
    return cliente
  }

  // El documento no se repite (sin contar al mismo cliente)
  const exigirDocumentoLibre = async ({ tipoDocumento, numeroDocumento }, idPropio = null) => {
    const existente = await repo.buscarPorDocumento(tipoDocumento, numeroDocumento)
    if (existente && existente.id !== idPropio) {
      throw new ConflictError(`Ya existe el cliente ${tipoDocumento} ${numeroDocumento}: ${existente.nombre}.`, { campo: 'numeroDocumento' })
    }
  }

  return {
    // Por nombre o documento; el genérico siempre va primero
    buscar: ({ buscar = '', limite = 20 } = {}) => repo.buscar({ texto: buscar.trim(), limite }),

    // Pantalla de Clientes: todos menos el genérico
    listar: () => repo.listar(),

    obtener,

    async crear(datos) {
      const cliente = prepararCliente(datos)
      await exigirDocumentoLibre(cliente)
      return repo.buscarPorId(await repo.crear(cliente))
    },

    // Nombre y documento. Las ventas apuntan al id, así que cambiar el documento no las afecta.
    async actualizar(id, datos) {
      const actual = await obtener(id)
      if (actual.generico) throw new ConflictError('El cliente genérico NN está protegido y no se puede editar.')
      const cliente = prepararCliente(datos)
      await exigirDocumentoLibre(cliente, actual.id)
      await repo.actualizar(actual.id, cliente)
      return repo.buscarPorId(actual.id)
    },
  }
}
