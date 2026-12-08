import { useEffect, useState } from 'react'
// TEMPORAL (4.9): el encargado se asigna con el login real; mientras, empleados y usuarios simulados
import { fetchEmpleados } from '@features/usuarios/services/empleadosSimulados'
import { fetchUsuarios } from '@features/usuarios/services/usuariosService'

import { PANADERO_ID } from '../utils/produccionHelpers'

// Empleados del sistema y, entre ellos, los panaderos: los que tienen un usuario activo
// con rol Panadero. Solo un panadero puede quedar como encargado de una orden.
export function useEmpleados() {
  const [empleados, setEmpleados] = useState([])
  const [panaderos, setPanaderos] = useState([])

  useEffect(() => {
    let activo = true
    Promise.all([fetchEmpleados(), fetchUsuarios()])
      .then(([listaEmpleados, usuarios]) => {
        if (!activo) return
        const idsPanaderos = new Set(
          usuarios
            .filter((u) => u.id_rol === PANADERO_ID && u.estado === 'Activo' && u.estadoRol === 'Activo' && !u.errorPerfil && !u.bloqueoPerfil && u.id_empleado != null)
            .map((u) => u.id_empleado)
        )
        setEmpleados(listaEmpleados)
        setPanaderos(listaEmpleados.filter((e) => e.estado === 'Activo' && idsPanaderos.has(e.id)))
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
