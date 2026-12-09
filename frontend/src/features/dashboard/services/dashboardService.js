// Acceso a datos del Dashboard contra /api/dashboard (fase 5). Todo se calcula en el backend.
//   obtenerResumen({ start, end }) → { kpis, serie: [{ date, ventas, compras }], pedidosRecientes, masVendidos }
import { http } from '@shared/api/http'
import { toInputValue, fromInputValue } from '../utils/dashboardHelpers'

export const dashboardService = {
  async obtenerResumen({ start, end }) {
    const r = await http.get(`/dashboard?desde=${toInputValue(start)}&hasta=${toInputValue(end)}`)
    return { ...r, serie: r.serie.map((d) => ({ date: fromInputValue(d.fecha), ventas: d.ventas, compras: d.compras })) }
  },

  // params: { fechaInicio, fechaFin, modulos, formato }
  // TODO: la exportación de reportes aún no existe en el backend; hoy solo se simula.
  async exportarReporte({ modulos }) {
    if (!modulos || modulos.length === 0) throw new Error('Selecciona al menos un módulo')
    return { ok: true }
  },
}
