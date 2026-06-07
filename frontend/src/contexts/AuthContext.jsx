import { createContext, useState, useCallback } from 'react'

export const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const stored = localStorage.getItem('lab_auth')
  const parsed = stored ? JSON.parse(stored) : null

  const [user, setUser] = useState(parsed?.user || null)
  const [token, setToken] = useState(parsed?.token || null)

  const login = useCallback((data) => {
    localStorage.setItem('lab_auth', JSON.stringify(data))
    setUser(data.user)
    setToken(data.token)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('lab_auth')
    setUser(null)
    setToken(null)
    window.location.href = '/login'
  }, [])

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
