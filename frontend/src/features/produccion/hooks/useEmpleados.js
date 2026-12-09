import { useEffect, useState } from 'react'
// TEMPORAL (4.9c): el encargado se asigna con empleados y cuentas reales; mientras, simulados
import { fetchEmpleados, getCuentaEmpleadoSimulada } from '@features/usuarios/services/empleadosSimulados'

import { PANADERO_ID } from '../utils/produccionHelpers'

// Empleados del sistema y, entre ellos, los panaderos: los que tienen un usuario activo
// con rol Panadero. Solo un panadero puede quedar como encargado de una orden.
export function useEmpleados() {
  const [empleados, setEmpleados] = useState([])
  const [panaderos, setPanaderos] = useState([])

  useEffect(() => {
    let activo = true
    fetchEmpleados()
      .then((listaEmpleados) => {
        if (!activo) return
        setEmpleados(listaEmpleados)
        setPanaderos(listaEmpleados.filter((e) => e.estado === 'Activo' && getCuentaEmpleadoSimulada(e)?.id_rol === PANADERO_ID))
      })
      .catch(() => {
        if (!activo) return
        setEmpleados([])
        setPanaderos([])
      })
    return () => {
      activo = false
    }
  }, [])

  return { empleados, panaderos }
}
