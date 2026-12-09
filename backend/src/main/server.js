import { config } from './config.js'
import { buildContainer } from './container.js'
import { createApp } from './app.js'
import { iniciarProgramadorProduccion } from './programadorProduccion.js'
import { iniciarProgramadorNotificaciones } from './programadorNotificaciones.js'

const container = await buildContainer()

if (container.db && !(await container.db.verificar())) {
  console.error('❌ No se pudo conectar a la base de datos (revisa DATABASE_URL en backend/.env)')
  process.exit(1)
}

const app = await createApp(container)
const servidor = app.listen(config.PORT, () => {
  console.log(`🚀 Servidor AL HORNO ejecutándose en http://localhost:${config.PORT}`)
  console.log(
    container.db
      ? `🗄️  Base de datos conectada · estado: http://localhost:${config.PORT}/health/db`
      : '🧪 Sin DATABASE_URL: los datos viven en memoria y se pierden al reiniciar'
  )
})

// Órdenes automáticas al iniciar cada franja de producción
const programador = config.PRODUCCION_AUTOMATICA === 'on'
  ? iniciarProgramadorProduccion({ produccion: container.produccion })
  : null

// Avisos de stock bajo, agotados y lotes por vencer o vencidos
const programadorAvisos = iniciarProgramadorNotificaciones({ notificaciones: container.notificaciones })

// Al detener el servidor (Ctrl+C) cierra las conexiones a la base
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.once(senal, () => {
    programador?.detener()
    programadorAvisos.detener()
    servidor.close(async () => {
      await container.db?.cerrar()
      process.exit(0)
    })
  })
}
