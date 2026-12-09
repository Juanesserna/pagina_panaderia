import { ConflictError, ForbiddenError, NotFoundError } from '../../domain/shared/errors.js'
import { CANALES, prepararLineas } from '../../domain/ventas/Venta.js'
import { crearComunVentas } from './comunVentas.js'

// Tienda en línea para el cliente con sesión: comprar (checkout) y "Mis pedidos".
//  · Cada compra es una venta con canal "pagina", pago único por transferencia, sin empleado.
//  · El precio lo pone el servidor y el stock se descuenta al crearla (si se anula, vuelve).
//  · El cliente solo ve sus compras y sube un comprobante mientras la compra está pendiente.
const pesos = (valor) => '$' + Number(valor).toLocaleString('es-CO')

export function crearCasosMisPedidos({
  ventaRepository: repo, productoRepository, usuarioRepository, almacenArchivos, notificaciones = null, reloj = () => new Date(),
}) {
  const comun = crearComunVentas({
    repo, productoRepository, usuarioRepository, almacenArchivos, reloj,
    nombre: 'pedido', canales: [CANALES.PAGINA], permisoAnular: ['Mis pedidos', 'Anular'],
  })

  // Solo cuentas de cliente compran en la tienda
  const idClienteDe = (usuario) => {
    if (usuario?.tipoPerfil !== 'Cliente' || usuario.idPerfil == null) {
      throw new ForbiddenError('Solo las cuentas de cliente pueden comprar en la tienda.')
    }
    return usuario.idPerfil
  }

  // Una compra de otra persona se trata como si no existiera
  const propia = async (id, usuario) => {
    const idCliente = idClienteDe(usuario)
    const venta = await repo.buscarPorId(id)
    if (!venta || venta.canal !== CANALES.PAGINA || venta.cliente?.id !== idCliente) {
      throw new NotFoundError(`El pedido ${id} no existe`)
    }
    return venta
  }

  return {
    async listar(usuario) {
      const idCliente = idClienteDe(usuario)
      return (await repo.listar({ canales: [CANALES.PAGINA] }))
        .filter((v) => v.cliente?.id === idCliente)
        .map((v) => comun.sinRutas(comun.conTotales(v)))
    },

    async obtener(id, usuario) {
      await propia(id, usuario)
      return comun.detalle(id)
    },

    async crear({ items }, usuario) {
      const idCliente = idClienteDe(usuario)
      const lineas = await comun.conPrecios(prepararLineas(items))
      const id = await repo.crear({
        fecha: reloj(), canal: CANALES.PAGINA, metodo: 'transferencia', pagoUnico: true, descontarStock: true,
        idCliente, empleado: null, idUsuario: comun.idUsuario(usuario), lineas,
      })
      const venta = await comun.detalle(id)
      await notificaciones?.avisar({
        tipo: 'NUEVA_VENTA', idVenta: venta.id,
        descripcion: `${venta.cliente.nombre} hizo la compra ${venta.id} en la página por ${pesos(venta.total)}.`,
      })
      return venta
    },

    async subirComprobante(id, { imagen }, usuario) {
      const venta = await propia(id, usuario)
      if (venta.estado !== 'pendiente') {
        throw new ConflictError('Solo puedes subir el comprobante mientras el pedido está pendiente.')
      }
      const conComprobante = await comun.subirComprobante(venta.id, 1, { imagen }, usuario)
      await notificaciones?.avisar({
        tipo: 'COMPROBANTE_PAGO', idVenta: venta.id,
        descripcion: `${venta.cliente.nombre} subió el comprobante de pago de la compra ${venta.id}.`,
      })
      return conComprobante
    },
  }
}
