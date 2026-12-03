import { useEffect, useState } from 'react'
import { fetchEmpleados } from '@features/empleados/services/empleadosService'
import { fetchUsuarios } from '@features/usuarios/services/usuariosService'

const ROL_PANADERO = 'Panadero'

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
            .filter((u) => u.rol === ROL_PANADERO && u.estado === 'Activo' && u.id_empleado != null)
            .map((u) => u.id_empleado)
        )
        setEmpleados(listaEmpleados)
        setPanaderos(listaEmpleados.filter((e) => idsPanaderos.has(e.id)))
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
