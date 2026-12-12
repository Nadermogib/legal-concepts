/**
 * @file AuthContext.jsx
 * سياق المصادقة الموحد للواجهة:
 * - إدارة رمز JWT في التخزين المحلي
 * - تتبع حالة تسجيل الدخول وبيانات المستخدم
 * - تتبع حساب الطوارئ
 * - توفير دوال تسجيل الدخول والخروج وتعديل البيانات
 */

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { login as apiLogin, getAuthProfile } from '../api/client.js'

const AuthContext = createContext(null)

const TOKEN_KEY = 'lc_auth_token'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(TOKEN_KEY) || null
    }
    return null
  })
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // التحقق من صحة الرمز وجلب بيانات المستخدم عند أول تحميل
  useEffect(() => {
    let isMounted = true

    async function initAuth() {
      const storedToken = localStorage.getItem(TOKEN_KEY)
      if (!storedToken) {
        if (isMounted) {
          setIsLoading(false)
        }
        return
      }

      try {
        const res = await getAuthProfile()
        if (isMounted && res?.user) {
          setUser(res.user)
          setToken(storedToken)
        }
      } catch (err) {
        if (isMounted) {
          localStorage.removeItem(TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    initAuth()

    // الاستماع لحدث انتهاء صلاحية الجلسة التلقائي
    const handleAuthExpired = () => {
      setToken(null)
      setUser(null)
    }

    window.addEventListener('lc_auth_expired', handleAuthExpired)
    return () => {
      isMounted = false
      window.removeEventListener('lc_auth_expired', handleAuthExpired)
    }
  }, [])

  // دالة تسجيل الدخول
  const login = useCallback(async ({ phone, password }) => {
    const res = await apiLogin({ phone, password })
    if (res?.token && res?.user) {
      localStorage.setItem(TOKEN_KEY, res.token)
      setToken(res.token)
      setUser(res.user)
      return res
    }
    throw new Error('استجابة تسجيل الدخول غير صالحة')
  }, [])

  // دالة تسجيل الخروج
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
  }, [])

  // تحديث بيانات المستخدم محلياً (مثلاً بعد تغيير رقم الجوال)
  const updateUser = useCallback((updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : prev))
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(token && user),
      isEmergency: Boolean(user?.isEmergency),
      login,
      logout,
      updateUser,
    }),
    [user, token, isLoading, login, logout, updateUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('يجب استخدام useAuth داخل نطاق <AuthProvider>')
  }
  return context
}

