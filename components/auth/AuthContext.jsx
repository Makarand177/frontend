'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { buildApiUrl, isApiRequestUrl, normalizeApiRequestUrl } from '@/lib/auth-url'

const AuthContext = createContext(undefined)
const SUBSCRIPTION_BLOCK_MESSAGE = 'Subscription for the company has ended. Please subscribe to login. Or call Atish 9021559907 for more details'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const storeAuthMessage = (message) => {
    if (typeof window === 'undefined') {
      return
    }

    window.sessionStorage.setItem('mk_auth_error', message)
  }

  const clearStoredAuth = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mk_token')
      localStorage.removeItem('mk_user')
    }
    setToken(null)
    setUser(null)
  }

  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = typeof window !== 'undefined' ? localStorage.getItem('mk_token') : null
      const storedUser = typeof window !== 'undefined' ? localStorage.getItem('mk_user') : null

      if (!storedToken || !storedUser) {
        setIsLoading(false)
        return
      }

      try {
        const response = await fetch(buildApiUrl('/api/auth/me'), {
          headers: {
            Authorization: `Bearer ${storedToken}`
          }
        })

        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.success) {
          if (data?.subscription_locked) {
            storeAuthMessage(data.error || SUBSCRIPTION_BLOCK_MESSAGE)
          }
          throw new Error(data.error || 'Session expired')
        }

        setToken(storedToken)
        setUser(data.user)
        localStorage.setItem('mk_user', JSON.stringify(data.user))
      } catch (_error) {
        clearStoredAuth()
      } finally {
        setIsLoading(false)
      }
    }

    initializeAuth()
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    if (!window.__mkOriginalFetch) {
      window.__mkOriginalFetch = window.fetch.bind(window)
    }

    const originalFetch = window.__mkOriginalFetch

    window.fetch = async (input, init = {}) => {
      const inputUrl = typeof input === 'string'
        ? input
        : (input instanceof URL ? input.href : null)

      if (!inputUrl || !isApiRequestUrl(inputUrl)) {
        return originalFetch(input, init)
      }

      const headers = new Headers(init.headers || {})
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`)
      }

      const response = await originalFetch(normalizeApiRequestUrl(inputUrl), {
        ...init,
        headers
      })

      if (response.status === 401 || response.status === 403) {
        try {
          const payload = await response.clone().json()
          if (payload?.subscription_locked) {
            storeAuthMessage(payload.error || SUBSCRIPTION_BLOCK_MESSAGE)
            clearStoredAuth()
            if (typeof window !== 'undefined') {
              window.location.hash = ''
            }
          } else if (response.status === 401) {
            storeAuthMessage(payload.error || 'Session expired. Please sign in again.')
            clearStoredAuth()
            if (typeof window !== 'undefined') {
              window.location.hash = ''
            }
          }
        } catch (_error) {
          // Ignore non-JSON error bodies
        }
      }

      return response
    }

    return () => {
      window.fetch = originalFetch
    }
  }, [token])

  const login = (nextToken, nextUser) => {
    localStorage.setItem('mk_token', nextToken)
    localStorage.setItem('mk_user', JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
  }

  const updateUser = (nextUser) => {
    localStorage.setItem('mk_user', JSON.stringify(nextUser))
    setUser(nextUser)
  }

  const logout = async () => {
    const currentToken = localStorage.getItem('mk_token')

    if (currentToken) {
      try {
        await fetch(buildApiUrl('/api/auth/logout'), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${currentToken}`
          }
        })
      } catch (_error) {
        // Ignore transport failures during logout
      }
    }

    localStorage.removeItem('mk_token')
    localStorage.removeItem('mk_user')
    setToken(null)
    setUser(null)
    if (typeof window !== 'undefined') {
      window.location.hash = ''
    }
  }

  const value = useMemo(() => ({
    user,
    token,
    isLoading,
    login,
    updateUser,
    logout,
    authHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    isAuthenticated: Boolean(token && user)
  }), [user, token, isLoading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
