// Producción automática: cada minuto revisa si empezó una franja y genera su orden.
// Cada franja se intenta UNA vez por día y por proceso: si sus insumos no alcanzaron, no se vuelve
// a intentar más tarde. Al encender el servidor se intenta la franja en curso (las anteriores del
// día no). Si dos servidores corren a la vez, el índice único de la base evita la orden repetida.
export function iniciarProgramadorProduccion({ produccion, intervaloMs = 60_000, log = console }) {
  const intentadas = new Set()
  let revisando = false

  async function revisar() {
    if (revisando) return
    revisando = true
    try {
      const actual = await produccion.franjaActual()
      if (!actual) return
      const clave = `${actual.fecha}|${actual.franja}`
      if (intentadas.has(clave)) return

      const res = await produccion.generarAutomatica()
      intentadas.add(clave) // si falló la conexión (lanzó), se reintenta en el siguiente minuto
      if (res.orden) {
        log.info(`🥖 Orden automática ${res.orden.id} · ${res.franja} ${res.fecha} · ${res.orden.items.length} producto(s)`)
      } else {
        log.info(`🥖 Franja ${actual.franja} ${actual.fecha}: ${res.motivo}`)
      }
      for (const o of res.omitidos) log.warn(`   ⚠️  Se omitió "${o.nombre}": ${o.motivo}`)
    } catch (err) {
      log.error('❌ No se pudo generar la orden automática:', err.message)
    } finally {
      revisando = false
    }
  }

  revisar()
  const intervalo = setInterval(revisar, intervaloMs)
  return { revisar, detener: () => clearInterval(intervalo) }
}
