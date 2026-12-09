import { useEffect, useState } from 'react'
import { ordenesService } from '../services/ordenesService'

// Panaderos que pueden quedar a cargo de una orden: empleados activos con cuenta activa y rol Panadero
// (los da el backend). Solo se piden si quien usa la pantalla puede crear o editar órdenes.
export function useEncargados(habilitado) {
  const [encargados, setEncargados] = useState([])

  useEffect(() => {
    if (!habilitado) return undefined
    let activo = true
    ordenesService.encargados().then(
      (lista) => { if (activo) setEncargados(lista) },
      () => { if (activo) setEncargados([]) },
    )
    return () => {
      activo = false
    }
  }, [habilitado])

  return encargados
}
