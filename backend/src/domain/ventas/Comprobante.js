import { ValidationError } from '../shared/errors.js'

// Comprobante de pago: imagen que llega como data URL ("data:image/png;base64,...").
// Se revisa el contenido real (no solo lo que dice el texto) y el tamaño.
export const MAX_BYTES_COMPROBANTE = 2 * 1024 * 1024
const FORMATOS = [
  { tipo: 'image/png', extension: 'png', firma: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { tipo: 'image/jpeg', extension: 'jpg', firma: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { tipo: 'image/webp', extension: 'webp', firma: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
]

// Devuelve { contenido: Buffer, tipo, extension }
export function leerImagenComprobante(dataUrl) {
  const partes = /^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(typeof dataUrl === 'string' ? dataUrl : '')
  if (!partes) throw new ValidationError('El comprobante debe ser una imagen (PNG, JPG o WEBP).')
  const contenido = Buffer.from(partes[2], 'base64')
  if (contenido.length === 0) throw new ValidationError('La imagen del comprobante está vacía.')
  if (contenido.length > MAX_BYTES_COMPROBANTE) throw new ValidationError('La imagen del comprobante no puede pasar de 2 MB.')
  const formato = FORMATOS.find((f) => f.firma(contenido))
  if (!formato) throw new ValidationError('El comprobante debe ser una imagen PNG, JPG o WEBP.')
  return { contenido, tipo: formato.tipo, extension: formato.extension }
}
