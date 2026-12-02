// Almacén en memoria compatible con useSyncExternalStore. TEMPORAL: permite que varios módulos
// compartan datos mientras no haya backend; se pierde al recargar la página.
export function crearAlmacen(inicial) {
  let datos = inicial
  const oyentes = new Set()

  return {
    obtener: () => datos,
    suscribir: (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    // Acepta el valor nuevo o una función (previo) => nuevo, igual que un setState.
    actualizar: (cambio) => {
      datos = typeof cambio === 'function' ? cambio(datos) : cambio
      oyentes.forEach((oyente) => oyente())
    },
  }
}
