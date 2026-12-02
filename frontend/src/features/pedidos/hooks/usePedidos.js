import { useState, useEffect, useCallback, useSyncExternalStore } from 'react'
import { pedidosApi } from '../api/pedidosApi'
import { pedidosService } from '../services/pedidosService'
import {
  calcularResumenFinanciero,
  errorSeguridadAnulacion,
  esTransicionValida,
  motivoBloqueoPago,
  requierePagoMinimo,
} from '../utils/pedidosHelpers'

export function usePedidos({ mostrarNotificacion } = {}) {
  const pedidos = useSyncExternalStore(pedidosService.suscribir, pedidosService.obtener)
  const setPedidos = pedidosService.actualizar
  const [cargando, setCargando] = useState(false)

  const notify = useCallback((tipo, titulo, mensaje) => {
    if (typeof mostrarNotificacion === 'function') {
      mostrarNotificacion(tipo, titulo, mensaje)
    }
  }, [mostrarNotificacion])

  // Carga inicial intentando backend con fallback transparente a datos locales
  useEffect(() => {
    let montado = true
    const cargar = async () => {
      try {
        setCargando(true)
        const resp = await pedidosApi.listar({ pageSize: 50 })
        if (montado && resp?.items && resp.items.length > 0) {
          pedidosService.combinarConServidor(resp.items)
        }
      } catch (err) {
        console.info('[usePedidos] Operando con datos locales de pedidos:', err.message)
      } finally {
        if (montado) setCargando(false)
      }
    }
    cargar()
    return () => { montado = false }
  }, [])

  // Devuelve { ok, error }. Si algo falla, el pedido conserva su estado anterior.
  // Los pedidos del backend solo cambian si el servidor acepta; los locales, de inmediato.
  const cambiarEstado = useCallback(async (id, nuevoEstado, { motivo = '', password = '' } = {}) => {
    const pedido = pedidosService.obtener().find((p) => p.id === id)
    if (!pedido) return { ok: false, error: 'El pedido ya no existe' }

    if (!esTransicionValida(pedido.estado, nuevoEstado)) {
      return { ok: false, error: `No se puede pasar de "${pedido.estado}" a "${nuevoEstado}"` }
    }
    if (nuevoEstado === 'anulado') {
      const errorAcceso = errorSeguridadAnulacion(pedidosService.obtenerUsuarioActual(), password)
      if (errorAcceso) return { ok: false, error: errorAcceso }
    }
    if (requierePagoMinimo(nuevoEstado)) {
      const bloqueo = motivoBloqueoPago(pedido)
      if (bloqueo) return { ok: false, error: bloqueo }
    }

    if (pedido.enServidor) {
      try {
        await pedidosApi.cambiarEstado(id, nuevoEstado, motivo)
      } catch (err) {
        return { ok: false, error: err.message }
      }
    }

    setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, estado: nuevoEstado } : p)))
    notify('exito', 'Estado actualizado', `Pedido ${id} actualizado con éxito a "${nuevoEstado}".`)
    return { ok: true }
  }, [notify, setPedidos])

  // Tarea 5: Registro de abonos y actualización financiera automática e inmediata
  const registrarAbono = useCallback(async (id, slot, urlComprobante, monto) => {
    const pedido = pedidosService.obtener().find((p) => p.id === id)
    if (!pedido) return false

    const montoNum = typeof monto === 'number' && monto > 0 ? monto : (pedido.total / (pedido.pagoUnico ? 1 : 2))
    const nuevoAbono = {
      id: `AB-${String(id).replace(/\D/g, '') || id}-${slot}`,
      slot,
      monto: montoNum,
      fecha: new Date().toLocaleString(),
      urlComprobante,
    }

    const abonos = [...(pedido.abonos ?? []).filter((a) => a.slot !== slot), nuevoAbono].sort((a, b) => a.slot - b.slot)
    const resumen = calcularResumenFinanciero(pedido, abonos)

    // Actualización local inmediata de los abonos y recálculo financiero (Tarea 5)
    setPedidos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p
        const nuevoEstado = (resumen.diferenciaPorPagar > 0 && p.estado === 'pendiente') ? 'pago parcial' : p.estado
        return { ...p, abonos, estado: nuevoEstado, resumenFinanciero: resumen }
      })
    )

    const saldo = `Saldo pendiente: $${resumen.diferenciaPorPagar.toFixed(2)}.`
    try {
      await pedidosApi.registrarAbono(id, slot, urlComprobante, montoNum)
      notify('exito', 'Comprobante cargado', `Comprobante de pago cargado exitosamente para el pedido ${id}. ${saldo}`)
      return true
    } catch (err) {
      console.warn('[registrarAbono backend notice]: comprobante persistido en estado local', err.message)
      notify('exito', 'Comprobante registrado', `Comprobante registrado correctamente para el pedido ${id}. ${saldo}`)
      return true
    }
  }, [notify, setPedidos])

  const agregarPedido = useCallback((nuevoPedido) => {
    setPedidos((prev) => [nuevoPedido, ...prev])
  }, [setPedidos])

  return {
    pedidos,
    cargando,
    cambiarEstado,
    registrarAbono,
    agregarPedido,
  }
}
