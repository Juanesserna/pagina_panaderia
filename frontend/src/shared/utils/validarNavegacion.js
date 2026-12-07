export function validarNavegacion(event, error, marcar) {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return

  const campo = event.target
  if (campo.closest('select, [role="combobox"], button, [role="button"]')) return

  marcar()
  if (error && !event.shiftKey) event.preventDefault()
}
