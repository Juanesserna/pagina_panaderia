import { ValidationError } from '../shared/errors.js'

// Categorías de productos e insumos (tb_categorias). Reglas validadas el 2026-12-08:
//  · Nombre obligatorio y único (sin importar mayúsculas ni espacios de más).
//  · Imagen obligatoria si es de Producto o Ambos (se muestra en la página pública);
//    las de Insumo no llevan imagen.
//  · No se puede pasar a Producto si ya tiene insumos, ni a Insumo si ya tiene productos.
//  · Solo se elimina si no tiene productos ni insumos; si los tiene, se desactiva.
export const TIPOS_CATEGORIA = ['producto', 'insumo', 'ambos']
export const MAX_NOMBRE_CATEGORIA = 60

export const normalizarNombreCategoria = (nombre) => String(nombre ?? '').trim().replace(/\s+/g, ' ')
export const claveNombreCategoria = (nombre) => normalizarNombreCategoria(nombre).toLocaleLowerCase('es')

const esUrlImagen = (url) => {
  try {
    const u = new URL(url)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.')
  } catch {
    return false
  }
}

// Valida y deja listos los datos de una categoría (nueva o editada)
export function prepararCategoria({ nombre, tipo, urlImagen, activa = true }) {
  const limpio = normalizarNombreCategoria(nombre)
  if (!limpio) throw new ValidationError('El nombre de la categoría es obligatorio')
  if (limpio.length > MAX_NOMBRE_CATEGORIA) {
    throw new ValidationError(`El nombre no puede pasar de ${MAX_NOMBRE_CATEGORIA} caracteres`)
  }
  if (!TIPOS_CATEGORIA.includes(tipo)) throw new ValidationError('El tipo debe ser producto, insumo o ambos')

  let imagen = null
  if (tipo !== 'insumo') {
    imagen = String(urlImagen ?? '').trim()
    if (!imagen) throw new ValidationError('Las categorías de productos necesitan una imagen (se muestra en la página)')
    if (!esUrlImagen(imagen)) throw new ValidationError('La imagen debe ser una dirección http:// o https:// válida')
  }
  return { nombre: limpio, tipo, urlImagen: imagen, activa: Boolean(activa) }
}
