import { normalizarNombre, validarCampo, validarNombrePersonal, FORMATO_RAZON_SOCIAL, MAX_NOMBRE_COMPLETO } from '../../auth/utils/authValidations.js'
// TEMPORAL (hasta el login real, fase 4.9): copia simulada de los perfiles que usa el módulo Usuarios
// (cuentas, registro, perfil) y el encargado de Producción. La pantalla de Clientes y la de Empleados
// ya usan la API; esto se elimina cuando las cuentas vivan en la base de datos.
import { cuentaTieneRolCliente } from './usuariosService.js'
import { tieneCuentaEmpleado } from './empleadosSimulados.js'

export const CLIENTE_NN_ID = 'NN'
export const TIPOS_DOCUMENTO = Object.freeze(['CC', 'TI', 'CE', 'NIT', 'PAS', 'PPT'])

// Datos ficticios para probar búsqueda, filtros y paginación.
let clientes = [
  {
    id: 1,
    nombre: 'Sebastian Martínez',
    tipoDocumento: 'CC',
    documento: '1234567890',
    id_usuario: null,
  },
  {
    id: 2,
    nombre: 'Carlos Gómez',
    tipoDocumento: 'CC',
    documento: '3344556677',
    id_usuario: 5,
  },
  {
    id: 3,
    nombre: 'María Fuentes',
    tipoDocumento: 'CC',
    documento: '2233445566',
    id_usuario: null,
  },
  {
    id: 4,
    nombre: 'Andrés Rodríguez',
    tipoDocumento: 'CC',
    documento: '4567891230',
    id_usuario: 3,
  },
  {
    id: 5,
    nombre: 'Laura Gómez',
    tipoDocumento: 'TI',
    documento: '1023456789',
    id_usuario: null,
  },
  {
    id: 6,
    nombre: 'Santiago Pérez',
    tipoDocumento: 'CC',
    documento: '9876543210',
    id_usuario: null,
  },
  {
    id: 7,
    nombre: 'Valentina Torres',
    tipoDocumento: 'CE',
    documento: '876543210',
    id_usuario: 6,
  },
  {
    id: 8,
    nombre: 'Daniel Herrera',
    tipoDocumento: 'PAS',
    documento: 'AB123456',
    id_usuario: 7,
  },
  {
    id: 9,
    nombre: 'Camila Ramírez',
    tipoDocumento: 'CC',
    documento: '7654321098',
    id_usuario: null,
  },
  {
    id: 10,
    nombre: 'Sebastián Castro',
    tipoDocumento: 'NIT',
    documento: '900123456',
    id_usuario: null,
  },
  {
    id: 11,
    nombre: 'Isabella Morales',
    tipoDocumento: 'CC',
    documento: '6543210987',
    id_usuario: 8,
  },
  {
    id: 12,
    nombre: 'Mateo Vargas',
    tipoDocumento: 'CC',
    documento: '5432109876',
    id_usuario: null,
  },
  {
    id: CLIENTE_NN_ID,
    nombre: 'Cliente no identificado',
    tipoDocumento: 'NN',
    documento: 'NN',
    id_usuario: null,
  },
]


const demora = (ms = 500) => new Promise(resolve => setTimeout(resolve, ms))
let nextId = Math.max(...clientes.filter(cliente => Number.isSafeInteger(cliente.id)).map(cliente => cliente.id)) + 1
const editando = new Set()

export class ErrorCliente extends Error {
  constructor(mensaje, campo) {
    super(mensaje)
    this.campo = campo
  }
}

const esNN = valor => typeof valor === 'string' && valor.trim().toUpperCase() === CLIENTE_NN_ID

export function esClienteGenerico(cliente) {
  return Boolean(cliente && [cliente.id, cliente.tipoDocumento, cliente.documento].some(esNN))
}

function normalizarId(id) {
  const numero = typeof id === 'string' ? Number(id) : id
  return Number.isSafeInteger(numero) && numero > 0 && (typeof id !== 'string' || String(numero) === id) ? numero : null
}

export function normalizarDatosCliente(data) {
  const tipoDocumento = String(data.tipoDocumento ?? '').trim()
  const nombre = String(data.nombre ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
  return {
    nombre: tipoDocumento === 'NIT' ? nombre : normalizarNombre(nombre),
    tipoDocumento,
    documento: String(data.documento ?? '').trim().toUpperCase(),
  }
}

export function erroresCliente(datos, idExcluir) {
  const errores = {}
  const { nombre, tipoDocumento, documento } = datos
  if (tipoDocumento === 'NIT') {
    if (nombre.length < 3 || nombre.length > MAX_NOMBRE_COMPLETO || !FORMATO_RAZON_SOCIAL.test(nombre) || !/\p{L}/u.test(nombre)) {
      errores.nombre = 'Ingresa una razón social válida de 3 a 80 caracteres.'
    }
  } else {
    const errorNombre = validarNombrePersonal(nombre)
    if (errorNombre) errores.nombre = errorNombre
  }

  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) {
    errores.tipoDocumento = esNN(tipoDocumento)
      ? 'NN está reservado para el cliente genérico del sistema.'
      : 'Selecciona un tipo de documento válido.'
  }
  if (esNN(tipoDocumento) || esNN(documento)) {
    errores.documento = 'NN está reservado para el cliente genérico del sistema.'
  } else if (!errores.tipoDocumento) {
    const anterior = clientes.find(cliente => cliente.id === normalizarId(idExcluir))
    const conservaDocumento = anterior?.tipoDocumento === tipoDocumento && anterior.documento === documento
    const mensaje = conservaDocumento ? '' : validarCampo('documentNumber', { documentNumber: documento, documentType: tipoDocumento })
    if (mensaje) errores.documento = mensaje
    else if (clientes.some(cliente =>
      cliente.id !== normalizarId(idExcluir) && cliente.tipoDocumento === tipoDocumento && cliente.documento === documento
    )) {
      errores.documento = 'Ya existe un cliente con ese tipo y número de documento.'
    }
  }
  return errores
}

function validarDatos(data, idExcluir) {
  const campos = ['nombre', 'tipoDocumento', 'documento']
  if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(campo => !campos.includes(campo))) {
    throw new ErrorCliente('La solicitud contiene datos inválidos o campos protegidos.')
  }
  const datos = normalizarDatosCliente(data)
  const error = Object.entries(erroresCliente(datos, idExcluir))[0]
  if (error) throw new ErrorCliente(error[1], error[0])
  return datos
}

export async function fetchClientes() {
  await demora(400)
  return clientes.map(cliente => ({ ...cliente }))
}

export async function buscarClientePorDocumento(documento, tipoDocumento) {
  await demora(300)
  const numero = String(documento ?? '').trim().toUpperCase()
  const cliente = clientes.find(item => item.documento === numero &&
    (!tipoDocumento || item.tipoDocumento === tipoDocumento))
  return cliente ? { ...cliente } : null
}

export async function createCliente(data) {
  await demora(600)
  const datos = validarDatos(data)
  const nuevo = { id: nextId++, ...datos, id_usuario: null }
  clientes = [...clientes, nuevo]
  return { ...nuevo }
}

export async function updateCliente(id, data) {
  if (esNN(id)) throw new ErrorCliente('El cliente genérico NN está protegido y no se puede editar.')
  const idCliente = normalizarId(id)
  if (idCliente == null) throw new ErrorCliente('El identificador del cliente no es válido.')
  if (editando.has(idCliente)) throw new ErrorCliente('Ya hay una operación en curso para el cliente.')
  editando.add(idCliente)

  try {
    await demora(600)
    const anterior = clientes.find(cliente => cliente.id === idCliente)
    if (!anterior) throw new ErrorCliente('No se encontró el cliente que deseas actualizar.')
    if (esClienteGenerico(anterior)) throw new ErrorCliente('El cliente genérico NN está protegido y no se puede editar.')
    const datos = validarDatos(data, idCliente)
    if (Object.keys(datos).every(campo => datos[campo] === anterior[campo])) {
      throw new ErrorCliente('No hay cambios para guardar.')
    }
    Object.assign(anterior, datos)
    return { ...anterior }
  } finally {
    editando.delete(idCliente)
  }
}

export function tieneCuentaCliente(idUsuario) {
  const id = normalizarId(idUsuario)
  return id != null && clientes.some(cliente => cliente.id_usuario === id)
}

export function getClientePorCuenta(idUsuario) {
  const id = normalizarId(idUsuario)
  if (id == null) return null
  const vinculados = clientes.filter(cliente => cliente.id_usuario === id)
  return vinculados.length === 1 && !esClienteGenerico(vinculados[0]) ? { ...vinculados[0] } : null
}

export function vincularUsuarioCliente(idCliente, idUsuario) {
  if (esNN(idCliente)) throw new ErrorCliente('El cliente genérico NN no puede tener cuenta.')
  const cliente = clientes.find(item => item.id === normalizarId(idCliente))
  if (!cliente) throw new ErrorCliente('El cliente seleccionado no existe.')
  if (esClienteGenerico(cliente)) throw new ErrorCliente('El cliente genérico NN no puede tener cuenta.')
  if (cliente.id_usuario !== null) throw new ErrorCliente('Este cliente ya tiene una cuenta de acceso.')

  const usuarioId = normalizarId(idUsuario)
  if (usuarioId == null) throw new ErrorCliente('El identificador del usuario no es válido.')
  if (tieneCuentaCliente(usuarioId) || tieneCuentaEmpleado(usuarioId)) {
    throw new ErrorCliente('Esta cuenta ya está vinculada a un perfil.')
  }

  if (!cuentaTieneRolCliente(usuarioId)) throw new ErrorCliente('Se requiere una cuenta con rol Cliente.')

  cliente.id_usuario = usuarioId
  return { ...cliente }
}
