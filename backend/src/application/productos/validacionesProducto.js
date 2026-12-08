import { ConflictError, ValidationError } from '../../domain/shared/errors.js'
import { UNIDAD_FICHA_DE } from '../../domain/productos/Producto.js'

const TIPOS_CATEGORIA_PRODUCTO = ['producto', 'ambos']
const nombres = (productos) => productos.map((p) => p.nombre).join(', ')
const clave = (nombre) => String(nombre ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')

// RN-10: el nombre es único entre todos los productos (sin distinguir mayúsculas)
export async function validarNombreUnico(repo, nombre, idExcluir = null) {
  const otro = await repo.buscarPorNombre(nombre)
  if (otro && otro.id !== idExcluir && clave(otro.nombre) === clave(nombre)) {
    throw new ConflictError(`Ya existe un producto con el nombre "${otro.nombre}".`)
  }
}

// La categoría debe ser de productos (o ambos); si se está asignando, además activa
export async function validarCategoria(categoriaRepository, idCategoria, asignando) {
  const categoria = await categoriaRepository.buscarPorId(idCategoria)
  if (!categoria) throw new ValidationError(`La categoría ${idCategoria} no existe.`)
  if (!TIPOS_CATEGORIA_PRODUCTO.includes(categoria.tipo)) {
    throw new ValidationError(`"${categoria.nombre}" es una categoría de insumos, no de productos.`)
  }
  if (asignando && !categoria.activa) {
    throw new ValidationError(`La categoría "${categoria.nombre}" está inactiva.`)
  }
  return categoria
}

const validarUnidadLinea = (linea, nombre, unidadComponente) => {
  const esperada = UNIDAD_FICHA_DE[unidadComponente]
  if (esperada && linea.unidad !== esperada) {
    throw new ValidationError(
      `"${nombre}" se maneja en ${unidadComponente}: en la ficha va en ${esperada} (no ${linea.unidad}).`
    )
  }
}

// Revisa cada línea de la receta contra su componente y le pone el nombre real.
// RN-03 y RN-09: un producto solo usa como componente un Intermedio activo y con receta.
// Un insumo nuevo en la receta debe estar activo (los que ya estaban se conservan aunque se inactiven).
export async function validarComponentes({ productoRepository, insumoRepository }, producto, anterior = null) {
  const yaEstaba = (linea) => anterior?.receta.some(
    (l) => l.origen === linea.origen && Number(l.idComponente) === linea.idComponente
  )
  for (const linea of producto.receta) {
    if (linea.origen === 'INSUMO') {
      const insumo = await insumoRepository.buscarPorId(linea.idComponente)
      if (!insumo) throw new ValidationError(`El insumo ${linea.idComponente} no existe.`)
      if (!insumo.activo && !yaEstaba(linea)) {
        throw new ValidationError(`"${insumo.nombre}" está inactivo y no puede agregarse a la receta.`)
      }
      validarUnidadLinea(linea, insumo.nombre, insumo.unidad)
      linea.nombre = insumo.nombre
      continue
    }
    const comp = await productoRepository.buscarPorId(linea.idComponente)
    if (!comp) {
      throw new ValidationError(`El componente ${linea.idComponente} no existe.`)
    }
    if (comp.tipo !== 'INTERMEDIO') {
      throw new ValidationError(`"${comp.nombre}" no es un producto Intermedio y no puede usarse como componente.`)
    }
    if (comp.estado !== 'ACTIVO') {
      throw new ValidationError(`"${comp.nombre}" está inactivo y no puede usarse como componente.`)
    }
    if (comp.receta.length === 0) {
      throw new ValidationError(`"${comp.nombre}" no tiene receta y no puede usarse como componente.`)
    }
    validarUnidadLinea(linea, comp.nombre, comp.unidadMedida)
    linea.nombre = comp.nombre
  }
}

// RN-08 (inactivar): un Intermedio no se inactiva si está en recetas de productos activos
export async function validarQueNoSeInactivaEnUso(repo, producto) {
  if (producto.tipo !== 'INTERMEDIO') return
  const usan = (await repo.buscarQueUsan(producto.id)).filter((p) => p.estado === 'ACTIVO')
  if (usan.length > 0) {
    throw new ConflictError(`No se puede inactivar "${producto.nombre}": se usa en la receta de ${nombres(usan)}.`)
  }
}

// RN-08 (eliminar): no se elimina un producto que sea componente de otra receta
export async function validarQueNoSeUsaComoComponente(repo, producto) {
  const usan = await repo.buscarQueUsan(producto.id)
  if (usan.length > 0) {
    throw new ConflictError(`No se puede eliminar "${producto.nombre}": se usa en la receta de ${nombres(usan)}.`)
  }
}
