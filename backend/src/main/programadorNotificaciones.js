// Notificaciones de inventario: cada minuto revisa stock y lotes (avisa solo lo nuevo) y cada hora
// borra las notificaciones viejas ya leídas. Si dos servidores corren a la vez, la tabla de alertas
// vigentes evita el aviso repetido.
export function iniciarProgramadorNotificaciones({ notificaciones, intervaloMs = 60_000, log = console }) {
  let revisando = false
  let vueltas = 0

  async function revisar() {
    if (revisando) return
    revisando = true
    try {
      const nuevas = await notificaciones.revisarInventario()
      if (nuevas > 0) log.info(`🔔 ${nuevas} aviso(s) de inventario nuevos`)
      if (vueltas++ % 60 === 0) await notificaciones.limpiar()
    } catch (err) {
      log.error('❌ No se pudo revisar el inventario para las notificaciones:', err.message)
    } finally {
      revisando = false
    }
  }

  revisar()
  const intervalo = setInterval(revisar, intervaloMs)
  return { revisar, detener: () => clearInterval(intervalo) }
}
