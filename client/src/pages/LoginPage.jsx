/**
 * @file LoginPage.jsx
 * صفحة تسجيل الدخول الرسمية لشركة المفاهيم القانونية
 * تدعم تسجيل الدخول برقم الجوال وكلمة المرور وحساب الطوارئ الاحتياطي
 */

import { useState } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { Phone, Lock, Eye, EyeOff, Loader2, AlertCircle, ShieldAlert, KeyRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import logo from '../assets/images/logo.png'

export default function LoginPage() {
  const { login, isAuthenticated, isLoading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [showEmergencyHelp, setShowEmergencyHelp] = useState(false)

  // مسار العودة بعد تسجيل الدخول
  const from = location.state?.from?.pathname || '/'

  // إذا كان المستخدم مسجلاً بالفعل، يتم توجيهه مباشرة
  if (!authLoading && isAuthenticated) {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!phone.trim()) {
      setErrorMessage('يرجى إدخال رقم الجوال')
      return
    }
    if (!password) {
      setErrorMessage('يرجى إدخال كلمة المرور')
      return
    }

    try {
      setIsSubmitting(true)
      await login({ phone: phone.trim(), password })
      navigate(from, { replace: true })
    } catch (err) {
      setErrorMessage(err.message || 'فشل تسجيل الدخول، يرجى التحقق من صحة البيانات')
    } finally {
      setIsSubmitting(false)
    }
  }

  const fillEmergencyPhone = () => {
    setPhone('0000000000')
    setShowEmergencyHelp(false)
    setErrorMessage('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1E2227] via-[#2A2E33] to-[#16181B] flex flex-col justify-center items-center px-4 py-12 selection:bg-amber-500 selection:text-white">
      {/* بطاقة الدخول المركزية */}
      <div className="w-full max-w-md bg-[#23272C] border border-white/10 rounded-3xl shadow-2xl overflow-hidden backdrop-blur-md">
        {/* الترويسة والشعار */}
        <div className="pt-10 pb-6 px-8 text-center bg-gradient-to-b from-white/[0.04] to-transparent border-b border-white/5">
          <div className="flex justify-center mb-4">
            <img
              src={logo}
              alt="شعار شركة المفاهيم القانونية"
              className="w-56 max-w-[85%] h-auto object-contain drop-shadow-md select-none"
              draggable="false"
            />
          </div>
          <h1 className="text-xl font-bold text-white tracking-wide">لوحة متابعة الحضور والانصراف</h1>
          <p className="text-xs text-neutral-400 mt-1">سجّل الدخول لمتابعة السجلات وإصدار التقارير المعتمدة</p>
        </div>

        {/* نموذج تسجيل الدخول */}
        <form onSubmit={handleSubmit} className="p-8 space-y-5" noValidate>
          {/* رسالة الخطأ إن وُجدت */}
          {errorMessage && (
            <div
              role="alert"
              className="bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs px-4 py-3 rounded-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-top-1"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* حقل رقم الجوال */}
          <div className="space-y-1.5">
            <label htmlFor="phone-input" className="block text-xs font-medium text-neutral-300">
              رقم الجوال
            </label>
            <div className="relative">
              <input
                id="phone-input"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="مثال: 0500000000"
                dir="ltr"
                disabled={isSubmitting}
                className="w-full bg-[#181B1E] border border-white/10 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-xl px-4 py-3 pl-11 text-sm text-white placeholder-neutral-500 transition-all outline-none text-left disabled:opacity-50"
                autoComplete="username"
                autoFocus
              />
              <Phone className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* حقل كلمة المرور */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password-input" className="block text-xs font-medium text-neutral-300">
                كلمة المرور
              </label>
              <button
                type="button"
                onClick={() => setShowEmergencyHelp((prev) => !prev)}
                className="text-[11px] text-amber-400 hover:text-amber-300 transition-colors cursor-pointer select-none"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
            <div className="relative">
              <input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                disabled={isSubmitting}
                className="w-full bg-[#181B1E] border border-white/10 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-xl px-4 py-3 pl-11 pr-11 text-sm text-white placeholder-neutral-500 transition-all outline-none text-left disabled:opacity-50"
                autoComplete="current-password"
              />
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white transition-colors cursor-pointer p-1"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* صندوق مساعدة حساب الطوارئ */}
          {showEmergencyHelp && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 text-xs text-amber-200/90 space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>حساب الطوارئ الاحتياطي</span>
              </div>
              <p className="text-[11px] leading-relaxed text-neutral-300">
                في حال نسيان كلمة المرور، يمكنك الدخول برقم الطوارئ المعتمد <strong className="text-amber-300 font-mono">0000000000</strong> مع كلمة مرور الطوارئ الرئيسية لإعادة ضبط كلمة المرور.
              </p>
              <button
                type="button"
                onClick={fillEmergencyPhone}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-medium rounded-lg text-[11px] transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>تعبئة رقم الطوارئ (10 أصفار)</span>
              </button>
            </div>
          )}

          {/* زر تسجيل الدخول */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 active:scale-[0.99] text-white font-semibold py-3 px-4 rounded-xl shadow-lg shadow-amber-900/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ التحقق...</span>
              </>
            ) : (
              <span>تسجيل الدخول</span>
            )}
          </button>
        </form>

        {/* تذييل البطاقة */}
        <div className="px-8 py-4 bg-white/[0.02] border-t border-white/5 text-center">
          <p className="text-[11px] text-neutral-400">
            نظام محمي ومعتمد © {new Date().getFullYear()} شركة المفاهيم القانونية
          </p>
        </div>
      </div>
    </div>
  )
}

