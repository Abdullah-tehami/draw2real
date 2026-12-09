import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import * as api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  // restore the session on first load — the token lives in localStorage
  useEffect(() => {
    api.fetchMe()
      .then(setUser)
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (identifier, password) => {
    const u = await api.login({ identifier, password })
    setUser(u)
    return u
  }, [])

  const register = useCallback(async (username, email, password) => {
    const u = await api.register({ username, email, password })
    setUser(u)
    return u
  }, [])

  const logout = useCallback(() => {
    api.logout()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
