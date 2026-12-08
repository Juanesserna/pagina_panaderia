import { useState, useCallback } from 'react'
import { useCategoriasContext } from '../context/useCategoriasContext'

const VALORES_INICIALES = { nombre: '', tipo: 'Producto', estado: 'Activa', urlImagen: '' }

// Normaliza un nombre para comparar duplicados (sin espacios y en minúsculas)
const normalizarNombre = (valor) => String(valor ?? '').trim().toLowerCase()

const validarUrlImagen = (url) => {
  if (!url || url.trim() === '') return false
  try {
    const parsed = new URL(url.trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    if (!parsed.hostname.includes('.')) return false
    return true
  } catch {
    return false
  }
}

// Estado del formulario de categoría (compartido por Nueva y Editar).
// Si recibe una categoría, arranca con sus valores.
export function useFormularioCategoria(categoria) {
  const { categorias } = useCategoriasContext()
  const [valores, setValores] = useState(() => ({
    nombre: categoria?.nombre ?? VALORES_INICIALES.nombre,
    tipo: categoria?.tipo ?? VALORES_INICIALES.tipo,
    estado: categoria?.estado ?? VALORES_INICIALES.estado,
    urlImagen: categoria?.urlImagen ?? VALORES_INICIALES.urlImagen,
  }))
  const [urlTocada, setUrlTocada] = useState(false)

  const cambiar = useCallback((campo, valor) => {
    setValores((prev) => ({ ...prev, [campo]: valor }))
  }, [])

  const tocarUrl = useCallback(() => {
    setUrlTocada(true)
  }, [])

  const reiniciar = useCallback(() => {
    setValores({ ...VALORES_INICIALES })
    setUrlTocada(false)
  }, [])

  const validar = useCallback(() => {
    const errorNombre = !valores.nombre?.trim()
    // Duplicado: mismo nombre (ignorando mayúsculas/espacios) en otra categoría distinta a la actual
    const nombreDuplicado =
      !errorNombre &&
      categorias.some(
        (c) =>
          c.id !== categoria?.id &&
          normalizarNombre(c.nombre) === normalizarNombre(valores.nombre)
      )
    // Las categorías de insumos no llevan imagen; las de productos (o ambos) sí.
    const urlInvalida = valores.tipo !== 'Insumo' && !validarUrlImagen(valores.urlImagen)
    const errorUrl = urlTocada && urlInvalida
    return {
      errorNombre,
      errorDuplicado: nombreDuplicado,
      errorUrl,
      esValido: !errorNombre && !nombreDuplicado && !urlInvalida,
    }
  }, [valores, urlTocada, categorias, categoria])

  return { valores, cambiar, reiniciar, validar, tocarUrl }
}
