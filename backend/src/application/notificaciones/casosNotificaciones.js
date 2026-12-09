import { NotFoundError } from '../../domain/shared/errors.js'
import { DIAS_RETENCION, TIPO, alertasDeInsumo, alertasDeProducto, puedeVer } from '../../domain/notificaciones/Notificacion.js'

// Notificaciones del panel.
//  · avisar(...) la usan otros módulos en el momento del evento. Nunca lanza: si falla, solo queda en el log
//    (una notificación no debe tumbar una venta ni una orden).
//  · revisarInventario() compara el stock y los lotes con las alertas vigentes y avisa solo las nuevas.
//  · Cada usuario ve las de sus módulos (según los permisos de su rol) y marca sus propias leídas.
export function crearCasosNotificaciones({
  notificacionRepository: repo, insumos, productoRepository, reloj = () => new Date(), log = console,
}) {
  const crear = (datos) => repo.crear({ ...datos, fecha: reloj() })

  async function avisar(datos) {
    try {
      await crear(datos)
    } catch (err) {
      log.error(`❌ No se pudo guardar la notificación ${datos.tipo}:`, err.message)
    }
  }

  async function revisarInventario() {
    const ahora = reloj()
    const [listaInsumos, { datos: productos }] = await Promise.all([
      insumos.listar(),
      productoRepository.buscarConFiltros({ pagina: 1, limite: 100_000 }),
    ])
    const alertas = [...listaInsumos.flatMap((i) => alertasDeInsumo(i, ahora)), ...productos.flatMap(alertasDeProducto)]
    const nuevas = new Set(await repo.sincronizarAlertas(alertas.map((a) => a.clave)))
    for (const { clave, ...alerta } of alertas) if (nuevas.has(clave)) await crear(alerta)
    return nuevas.size
  }

  const visibles = async (usuario) =>
    (await repo.listar({ idUsuario: usuario.id })).filter((n) => puedeVer(usuario.permisos, n))

  return {
    TIPO,
    avisar,
    revisarInventario,
    limpiar: () => repo.limpiar(new Date(reloj().getTime() - DIAS_RETENCION * 86_400_000)),

    listar: visibles,

    async marcar(id, leida, usuario) {
      const n = (await visibles(usuario)).find((x) => x.id === Number(id))
      if (!n) throw new NotFoundError(`La notificación ${id} no existe`)
      await repo.marcar([n.id], usuario.id, leida)
      return { ...n, leida }
    },

    async marcarTodas(usuario) {
      const pendientes = (await visibles(usuario)).filter((n) => !n.leida).map((n) => n.id)
      await repo.marcar(pendientes, usuario.id, true)
      return { marcadas: pendientes.length }
    },
  }
}
