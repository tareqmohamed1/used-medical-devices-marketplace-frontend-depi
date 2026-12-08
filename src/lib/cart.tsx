// Cart is local state only (the backend has no cart endpoint —
// an order is created per device at checkout). Sale devices only:
// donations never go in the cart, they use the separate donation
// request flow (see Donate.tsx). Kept in localStorage so a refresh
// does not lose it.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { DeviceDto } from './types'

const CART_KEY = 'recare_cart'

interface CartState {
  items: DeviceDto[]
  add: (d: DeviceDto) => void
  remove: (id: number) => void
  clear: () => void
  count: number
}

const CartContext = createContext<CartState | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<DeviceDto[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) ?? '[]') as DeviceDto[]
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(items))
  }, [items])

  const value = useMemo<CartState>(
    () => ({
      items,
      // One of each device, and never a donation (donations are free
      // and go through the verification flow instead).
      add: (d) =>
        setItems((prev) =>
          d.listingType !== 'Sale' || prev.some((x) => x.id === d.id)
            ? prev
            : [...prev, d],
        ),
      remove: (id) => setItems((prev) => prev.filter((x) => x.id !== id)),
      clear: () => setItems([]),
      count: items.length,
    }),
    [items],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartState {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
