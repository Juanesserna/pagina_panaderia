import { useEffect, useState } from 'react'
import { usePuede } from '@features/auth/services/authService'
import { fetchCuenta } from '../services/usuariosService'

// Cuenta de usuario vinculada a un empleado o cliente (para su detalle).
// Solo se consulta si quien mira puede ver Usuarios; si no, devuelve null.
export function useCuentaVinculada(idUsuario, abierto = true) {
  const puedeVer = usePuede('Usuarios')('Buscar')
  const consultar = abierto && puedeVer && idUsuario != null
  const [resultado, setResultado] = useState({ id: null, cuenta: null })

  useEffect(() => {
    if (!consultar) return
    let vigente = true
    fetchCuenta(idUsuario)
      .then((cuenta) => vigente && setResultado({ id: idUsuario, cuenta }))
      .catch(() => vigente && setResultado({ id: idUsuario, cuenta: null }))
    return () => {
      vigente = false
    }
  }, [consultar, idUsuario])

  return consultar && resultado.id === idUsuario ? resultado.cuenta : null
}
