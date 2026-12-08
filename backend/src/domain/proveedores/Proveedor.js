import { ValidationError } from '../shared/errors.js'

// Proveedores (tb_proveedor). Reglas validadas el 2026-12-08:
//  · Empresa, NIT, contacto, teléfono, correo y dirección son obligatorios.
//  · El NIT es único comparando solo sus dígitos (900.123.456-7 = 9001234567).
//  · Un proveedor con compras no se elimina: se desactiva.
export const LIMITES_PROVEEDOR = { nombre: 120, nit: 20, nombreContacto: 120, telefono: 20, email: 120, direccion: 150 }

const NIT_MIN_DIGITOS = 5
const TELEFONO_MIN_DIGITOS = 7
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const limpiar = (valor) => String(valor ?? '').trim().replace(/\s+/g, ' ')
const digitos = (valor) => String(valor ?? '').replace(/\D/g, '')

// Clave para comparar NITs: solo los dígitos
export const claveNit = (nit) => digitos(nit)

const ETIQUETAS = {
  nombre: 'El nombre de la empresa',
  nit: 'El NIT',
  nombreContacto: 'El nombre del contacto',
  telefono: 'El teléfono',
  email: 'El correo',
  direccion: 'La dirección',
}

// Valida y deja listos los datos de un proveedor (nuevo o editado)
export function prepararProveedor(datos) {
  const p = {}
  for (const campo of Object.keys(LIMITES_PROVEEDOR)) {
    p[campo] = limpiar(datos[campo])
    if (!p[campo]) throw new ValidationError(`${ETIQUETAS[campo]} es obligatorio`)
    if (p[campo].length > LIMITES_PROVEEDOR[campo]) {
      throw new ValidationError(`${ETIQUETAS[campo]} no puede pasar de ${LIMITES_PROVEEDOR[campo]} caracteres`)
    }
  }
  if (/[^0-9.-]/.test(p.nit)) throw new ValidationError('El NIT solo puede tener números, puntos y guion')
  if (digitos(p.nit).length < NIT_MIN_DIGITOS) throw new ValidationError('El NIT está incompleto')
  if (/[^0-9\s+()-]/.test(p.telefono)) throw new ValidationError('El teléfono solo puede tener números, espacios, + - ( )')
  if (digitos(p.telefono).length < TELEFONO_MIN_DIGITOS) throw new ValidationError('El teléfono está incompleto')
  p.email = p.email.toLowerCase()
  if (!EMAIL.test(p.email)) throw new ValidationError('El correo debe tener el formato nombre@empresa.com')
  p.activo = datos.activo === undefined ? true : Boolean(datos.activo)
  return p
}
