import { ValidationError } from '../shared/errors.js'

// Clientes (tb_clientes). En la fase 4.7 solo se buscan y se crean desde Ventas y Pedidos;
// la pantalla de Clientes completa llega en la 4.8.
// El cliente genérico (tipo NN) es el de las ventas sin documento y no se crea a mano.
export const TIPOS_DOCUMENTO = ['CC', 'TI', 'CE', 'NIT', 'PAS', 'PPT']
export const TIPO_GENERICO = 'NN'
export const MAX_NOMBRE = 120
const SOLO_DIGITOS = ['CC', 'TI']

const limpiar = (texto) => (typeof texto === 'string' ? texto.trim().replace(/\s+/g, ' ') : '')

// { nombre, tipoDocumento, numeroDocumento } listos para guardar
export function prepararCliente({ nombre, tipoDocumento, numeroDocumento }) {
  const n = limpiar(nombre)
  if (n.length < 2 || n.length > MAX_NOMBRE) {
    throw new ValidationError(`El nombre debe tener entre 2 y ${MAX_NOMBRE} caracteres.`)
  }
  if (!/^[\p{L}\p{N} .,'&-]+$/u.test(n)) throw new ValidationError('El nombre tiene caracteres no permitidos.')
  if (!TIPOS_DOCUMENTO.includes(tipoDocumento)) {
    throw new ValidationError(`Tipo de documento no válido. Permitidos: ${TIPOS_DOCUMENTO.join(', ')}.`)
  }
  const doc = limpiar(numeroDocumento).replace(/\s/g, '').toUpperCase()
  const formato = SOLO_DIGITOS.includes(tipoDocumento) ? /^\d{5,15}$/ : /^[A-Z0-9-]{4,20}$/
  if (!formato.test(doc)) {
    throw new ValidationError(SOLO_DIGITOS.includes(tipoDocumento)
      ? 'El número de documento debe tener entre 5 y 15 dígitos.'
      : 'El número de documento debe tener entre 4 y 20 letras, números o guiones.')
  }
  return { nombre: n, tipoDocumento, numeroDocumento: doc }
}
