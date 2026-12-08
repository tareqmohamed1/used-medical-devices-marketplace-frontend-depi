import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, setToken, getToken } from './api'
import type { RegisterRequest, UserDto } from './types'

interface AuthState {
  user: UserDto | null
  loading: boolean
  // Returns the signed-in user so the caller can redirect by the role
  // the BACKEND assigned (JWT / GET /api/auth/me). There is no role
  // picker anywhere: the role comes from the server, never from a
  // button the user pressed on the login screen.
  login: (email: string, password: string) => Promise<UserDto>
  register: (body: RegisterRequest) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      return
    }
    try {
      setUser(await api.me())
    } catch {
      setToken(null)
      setUser(null)
    }
  }, [])

  // Restore the session on load: if a token was saved, validate it with
  // GET /api/auth/me. An expired/invalid token just means "logged out".
  useEffect(() => {
    refresh().finally(() => setLoading(false))
  }, [refresh])

  // The API client fires `recare:unauthorized` on any 401: the token is
  // already cleared, so just drop the user from state here.
  useEffect(() => {
    const on401 = () => setUser(null)
    window.addEventListener('recare:unauthorized', on401)
    return () => window.removeEventListener('recare:unauthorized', on401)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password)
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(async (body: RegisterRequest) => {
    const res = await api.register(body)
    setToken(res.token)
    setUser(res.user)
  }, [])

  const logout = useCallback(() => {
    // Logout is stateless (backend AuthController): just discard the token.
    api.logout().catch(() => undefined)
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

/** Small helper: does the user have this role? */
export function hasRole(user: UserDto | null, role: string): boolean {
  return user?.roles.includes(role) ?? false
}
