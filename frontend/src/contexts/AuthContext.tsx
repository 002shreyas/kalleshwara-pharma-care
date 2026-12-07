import React, { createContext, useContext, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../services/api'
import { AuthUser } from '../types'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string, mfaCode?: string) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  async function refreshUser() {
    try {
      const me = await apiGet<AuthUser>('/auth/me')
      setUser(me)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [])

  async function login(email: string, password: string, mfaCode?: string): Promise<AuthUser> {
    const logged = await apiPost<AuthUser>('/auth/login', {
      email,
      password,
      mfa_code: mfaCode || undefined,
    })
    setUser(logged)
    return logged
  }

  async function logout() {
    try {
      await apiPost('/auth/logout')
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
