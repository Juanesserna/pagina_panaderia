import { useEffect, useMemo, useState } from 'react'
import { DIAS_RANGO_INICIAL, KPIS_VACIOS, agrupacionLabel } from '../constants/dashboard.constants'
import { dashboardService } from '../services/dashboardService'
import { agruparSerie, claveDeRango, etiquetaDeRango, modoAgrupacion, rangoUltimosDias } from '../utils/dashboardHelpers'

// Todo el estado y la lógica del panel: rango de fechas, carga del resumen, agrupación de las series
// y exportación. La pantalla solo dibuja.
export function useDashboard() {
  const [rango, setRango] = useState(() => rangoUltimosDias(DIAS_RANGO_INICIAL))

  // Resumen + el rango al que pertenece (así gráficas, KPI y textos siempre son coherentes entre sí,
  // incluso mientras llega el de un rango nuevo)
  const [resumen, setResumen] = useState({ rango: null, kpis: KPIS_VACIOS, serie: [], pedidosRecientes: [], masVendidos: [] })
  const [errorCarga, setErrorCarga] = useState(false)

  const clave = claveDeRango(rango)

  useEffect(() => {
    let activo = true
    dashboardService
      .obtenerResumen(rango)
      .then((datos) => {
        if (!activo) return
        setResumen({ ...datos, rango })
        setErrorCarga(false)
      })
      .catch(() => {
        if (activo) setErrorCarga(true)
      })
    return () => {
      activo = false
    }
  }, [rango, clave])

  const aplicarRango = (nuevo) => setRango(nuevo)
  const restablecerRango = () => setRango(rangoUltimosDias(DIAS_RANGO_INICIAL))

  const rangoMostrado = resumen.rango ?? rango
  const agrupacion = modoAgrupacion(rangoMostrado.start, rangoMostrado.end)
  const serieAgrupada = useMemo(() => agruparSerie(resumen.serie, agrupacion), [resumen.serie, agrupacion])

  return {
    cargando: resumen.rango === null && !errorCarga,
    errorCarga,
    kpis: resumen.kpis,
    pedidos: resumen.pedidosRecientes,
    productos: resumen.masVendidos,
    // rango seleccionado (lo que muestra el botón del encabezado)
    rango,
    etiquetaRango: etiquetaDeRango(rango),
    aplicarRango,
    restablecerRango,
    // datos del rango mostrado en gráficas y KPI
    periodo: { etiqueta: etiquetaDeRango(rangoMostrado), agrupacion: agrupacionLabel[agrupacion] },
    serieAgrupada,
    exportarReporte: (params) => dashboardService.exportarReporte(params),
  }
}
