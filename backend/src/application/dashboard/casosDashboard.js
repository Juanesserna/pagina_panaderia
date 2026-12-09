import { ValidationError } from '../../domain/shared/errors.js'
import { CANALES, calcularTotales as totalesVenta } from '../../domain/ventas/Venta.js'
import { calcularTotales as totalesCompra, hoyColombia } from '../../domain/compras/Compra.js'

// Dashboard (fase 5): todo se calcula aquí, con los días contados en hora de Colombia.
//   resumen({ desde, hasta }) (yyyy-mm-dd, ambos incluidos) →
//     { kpis: { ventas, numVentas, compras, numCompras, pedidos, anulados },
//       serie: [{ fecha, ventas, compras }] (un registro por día),
//       pedidosRecientes: [{ id, cliente, productos, total, estado, fecha }] (los 6 últimos, sin importar el rango),
//       masVendidos: [{ idProducto, nombre, unidades, ingresos, tendencia }] (top 5 del rango;
//         tendencia: % de unidades frente al período anterior de igual duración, null si antes no hubo) }
// "Ventas" = ventas y pedidos completados (presenciales, de la página y encargos), por la fecha en que se hicieron.
// "Compras" = compras no anuladas, por la fecha de la factura. "Pedidos" = encargos hechos en el rango.
// "Anulados" = ventas y pedidos anulados hechos en el rango.
const DIA = 86_400_000
const MAX_DIAS = 366
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const aMs = (f) => Date.parse(`${f}T00:00:00Z`)
const desdeMs = (ms) => new Date(ms).toISOString().slice(0, 10)

export function crearCasosDashboard({ ventaRepository, compras, reloj = () => new Date() }) {
  return {
    async resumen({ desde, hasta } = {}) {
      const hoy = hoyColombia(reloj())
      hasta ??= hoy
      desde ??= desdeMs(aMs(hasta) - 6 * DIA)
      if (!FECHA.test(desde) || !FECHA.test(hasta) || Number.isNaN(aMs(desde)) || Number.isNaN(aMs(hasta))) {
        throw new ValidationError('Las fechas deben tener el formato aaaa-mm-dd')
      }
      const dias = (aMs(hasta) - aMs(desde)) / DIA + 1
      if (dias < 1) throw new ValidationError('La fecha inicial no puede ser posterior a la final')
      if (dias > MAX_DIAS) throw new ValidationError(`El rango no puede pasar de ${MAX_DIAS} días`)
      const antesDesde = desdeMs(aMs(desde) - dias * DIA)

      const [todas, listaCompras] = await Promise.all([
        ventaRepository.listar({ canales: Object.values(CANALES) }),
        compras.listar(),
      ])
      const ventas = todas.map((v) => ({ ...v, ...totalesVenta(v.items), dia: hoyColombia(new Date(v.fecha)) }))
      const enRango = (dia, a = desde, b = hasta) => dia >= a && dia <= b
      const completadas = ventas.filter((v) => v.estado === 'completado')
      const vendidasRango = completadas.filter((v) => enRango(v.dia))
      const comprasRango = listaCompras
        .filter((c) => c.estado !== 'anulada' && enRango(c.fechaFactura))
        .map((c) => ({ dia: c.fechaFactura, total: c.total ?? totalesCompra(c).total }))

      const serie = Array.from({ length: dias }, (_, i) => ({ fecha: desdeMs(aMs(desde) + i * DIA), ventas: 0, compras: 0 }))
      const porDia = new Map(serie.map((d) => [d.fecha, d]))
      for (const v of vendidasRango) porDia.get(v.dia).ventas += v.total
      for (const c of comprasRango) porDia.get(c.dia).compras += c.total

      const unidades = (lista) => {
        const m = new Map()
        for (const v of lista) for (const i of v.items) {
          const p = m.get(i.idProducto) ?? { idProducto: i.idProducto, nombre: i.nombre, unidades: 0, ingresos: 0 }
          p.unidades += i.cantidad
          p.ingresos += i.cantidad * i.precioUnitario
          m.set(i.idProducto, p)
        }
        return m
      }
      const anteriores = unidades(completadas.filter((v) => enRango(v.dia, antesDesde, desdeMs(aMs(desde) - DIA))))
      const masVendidos = [...unidades(vendidasRango).values()]
        .sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos)
        .slice(0, 5)
        .map((p) => {
          const antes = anteriores.get(p.idProducto)?.unidades ?? 0
          return { ...p, tendencia: antes > 0 ? Math.round(((p.unidades - antes) / antes) * 100) : null }
        })

      const pedidosRecientes = ventas
        .filter((v) => v.canal === CANALES.ENCARGO)
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
        .slice(0, 6)
        .map((v) => ({
          id: v.id, cliente: v.cliente.nombre, estado: v.estado, fecha: v.fecha, total: v.total,
          productos: v.items.map((i) => `${i.nombre} ×${i.cantidad}`).join(', '),
        }))

      const sumar = (lista) => lista.reduce((s, x) => s + x.total, 0)
      return {
        desde, hasta,
        kpis: {
          ventas: sumar(vendidasRango),
          numVentas: vendidasRango.length,
          compras: sumar(comprasRango),
          numCompras: comprasRango.length,
          pedidos: ventas.filter((v) => v.canal === CANALES.ENCARGO && enRango(v.dia)).length,
          anulados: ventas.filter((v) => v.estado === 'anulado' && enRango(v.dia)).length,
        },
        serie,
        pedidosRecientes,
        masVendidos,
      }
    },
  }
}
