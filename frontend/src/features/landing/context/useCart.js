// Contexto y hook del carrito. Van aparte de CartContext.jsx para que ese archivo
// solo exporte el componente CartProvider (requisito de Fast Refresh).
import { createContext, useContext } from 'react'

export const CartContext = createContext(null)

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart debe usarse dentro de <CartProvider>')
  return ctx
}
