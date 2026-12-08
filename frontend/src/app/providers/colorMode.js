// Contexto del modo claro/oscuro. Va aparte de ThemeProvider.jsx para que ese archivo
// solo exporte componentes (requisito de Fast Refresh).
import { createContext, useContext } from 'react'

// Valor por defecto del contexto. Se exponen los dos nombres de "toggle"
// (toggleMode y toggleColorMode) para no romper ningún módulo que ya
// dependa de uno u otro.
export const ColorModeContext = createContext({
  mode: 'light',
  toggleMode: () => { },
  toggleColorMode: () => { },
})

export function useColorMode() {
  return useContext(ColorModeContext)
}
