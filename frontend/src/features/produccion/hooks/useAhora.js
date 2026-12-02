import { useEffect, useState } from 'react'

const UN_MINUTO_MS = 60 * 1000

// Hora actual en milisegundos, actualizada cada minuto, para recalcular los retrasos en pantalla.
export function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setAhora(Date.now()), UN_MINUTO_MS)
    return () => clearInterval(timer)
  }, [])

  return ahora
}
