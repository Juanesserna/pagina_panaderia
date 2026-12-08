export function filtrarBusquedaPorId(registros, termino, coincide) {
  if (/^\d+$/.test(termino)) {
    const exacto = registros.find(({ id }) => typeof id === 'number' && String(id) === termino)
    if (exacto) return [exacto]
  }
  return registros.filter(coincide)
}
