/**
 * @file CenterNotificationOverlay.jsx
 * إشعار منتصف الشاشة الاحترافي:
 * - يعرض بصمة الموظف (حضور أو انصراف) بتصميم عصري واضح يتضمن الاسم والدائرة والوقت
 * - يعرض بطاقة احتفالية أنيقة عند اكتمال تحضير الدائرة 100% مع وقت الاكتمال الدقيق
 * - يدعم الطابور المتسلسل عند تعدد البصمات، والإغلاق التلقائي بعد 7 ثوانٍ مع شريط تقدم
 * - يتوقف العد التنازلي تلقائياً عند تمرير المؤشر فوق البطاقة
 */

import { useEffect, useRef, useState } from 'react'
import {
  Fingerprint,
  LogOut,
  CheckCircle2,
  Building2,
  Clock,
  Users,
  X,
  ChevronLeft,
  Volume2,
  VolumeX,
  Sparkles,
} from 'lucide-react'
import { useNotifications } from '../context/NotificationContext.jsx'
import { formatTime12 } from '../lib/format.js'

const AUTO_CLOSE_MS = 7000

const TYPE_THEMES = {
  check_in: {
    badgeLabel: 'تسجيل حضور',
    subtitle: 'تم تسجيل بصمة الحضور بنجاح',
    accentGradient: 'from-[#1E8C5A] via-[#27a36a] to-[#176e46]',
    iconBg: 'bg-emerald-50 text-[#1E8C5A] ring-4 ring-emerald-100/80',
    badgeClasses: 'bg-emerald-50 text-[#1E8C5A] border-emerald-200',
    progressBar: 'bg-gradient-to-l from-[#1E8C5A] to-emerald-400',
    borderGlow: 'border-emerald-200/80 shadow-emerald-950/15',
    Icon: Fingerprint,
  },
  check_out: {
    badgeLabel: 'تسجيل انصراف',
    subtitle: 'تم تسجيل بصمة الانصراف بنجاح',
    accentGradient: 'from-[#2471A3] via-[#2e86c1] to-[#1B4F72]',
    iconBg: 'bg-sky-50 text-[#2471A3] ring-4 ring-sky-100/80',
    badgeClasses: 'bg-sky-50 text-[#2471A3] border-sky-200',
    progressBar: 'bg-gradient-to-l from-[#2471A3] to-sky-400',
    borderGlow: 'border-sky-200/80 shadow-sky-950/15',
    Icon: LogOut,
  },
  dept_completed: {
    badgeLabel: 'اكتمال تحضير الدائرة 100%',
    subtitle: 'أتمّ جميع موظفي الدائرة بصمة الحضور بنجاح',
    accentGradient: 'from-[#2A2E33] via-[#3A3F45] to-[#1E2227]',
    iconBg: 'bg-amber-50 text-amber-600 ring-4 ring-amber-200/70',
    badgeClasses: 'bg-amber-50 text-amber-800 border-amber-300/80',
    progressBar: 'bg-gradient-to-l from-amber-600 via-brand-olive to-emerald-500',
    borderGlow: 'border-amber-300/70 shadow-amber-950/20',
    Icon: CheckCircle2,
  },
}

export default function CenterNotificationOverlay() {
  const {
    activePopup,
    queueCount,
    dismissActivePopup,
    dismissAllPopups,
    soundEnabled,
    toggleSound,
  } = useNotifications()

  const [isPaused, setIsPaused] = useState(false)
  const remainingRef = useRef(AUTO_CLOSE_MS)
  const lastTickStartRef = useRef(null)
  const timerRef = useRef(null)

  // إعادة ضبط عداد الـ 7 ثوانٍ عند وصول إشعار جديد في مقدمة الطابور
  useEffect(() => {
    if (!activePopup) {
      remainingRef.current = AUTO_CLOSE_MS
      setIsPaused(false)
      return
    }
    remainingRef.current = AUTO_CLOSE_MS
    setIsPaused(false)
  }, [activePopup?.eventKey])

  // إدارة مؤقت الـ 7 ثوانٍ مع دعم الإيقاف المؤقت عند تمرير الماوس
  useEffect(() => {
    if (!activePopup) return undefined

    if (isPaused) {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      if (lastTickStartRef.current) {
        const elapsed = Date.now() - lastTickStartRef.current
        remainingRef.current = Math.max(400, remainingRef.current - elapsed)
        lastTickStartRef.current = null
      }
      return undefined
    }

    lastTickStartRef.current = Date.now()
    timerRef.current = setTimeout(() => {
      dismissActivePopup()
    }, remainingRef.current)

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [activePopup, isPaused, dismissActivePopup])

  // دعم الإغلاق بزر Escape
  useEffect(() => {
    if (!activePopup) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') dismissActivePopup()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activePopup, dismissActivePopup])

  if (!activePopup) return null

  const theme = TYPE_THEMES[activePopup.type] || TYPE_THEMES.check_in
  const { Icon } = theme
  const isDeptCompleted = activePopup.type === 'dept_completed'
  const formattedTime = formatTime12(activePopup.punchTime)

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={theme.badgeLabel}
      onClick={dismissActivePopup}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/35 backdrop-blur-[3px] print:hidden"
    >
      <div
        key={activePopup.eventKey}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className={`animate-center-pop relative w-full max-w-[460px] bg-white rounded-3xl border shadow-2xl overflow-hidden ${theme.borderGlow}`}
      >
        {/* شريط علوي زخرفي بلون الحالة */}
        <div className={`h-2 w-full bg-gradient-to-l ${theme.accentGradient}`} />

        {/* أزرار التحكم العلوية (صوت التنبيه + الإغلاق) */}
        <div className="flex items-center justify-between px-5 pt-4">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${theme.badgeClasses}`}
          >
            {isDeptCompleted && <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
            <span>{theme.badgeLabel}</span>
          </span>

          <div className="flex items-center gap-1.5">
            {queueCount > 1 && (
              <span className="text-[11px] font-bold text-text-muted bg-neutral-100 px-2.5 py-1 rounded-full">
                1 من {queueCount}
              </span>
            )}
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'كتم صوت التنبيه' : 'تفعيل صوت التنبيه'}
              aria-label={soundEnabled ? 'كتم صوت التنبيه' : 'تفعيل صوت التنبيه'}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={dismissActivePopup}
              aria-label="إغلاق الإشعار"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* جسم الإشعار الرئيسي */}
        <div className="px-6 pt-5 pb-6 text-center space-y-4">
          {/* الأيقونة المركزية */}
          <div className="flex justify-center">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm ${theme.iconBg}`}
            >
              <Icon className="w-8 h-8" strokeWidth={1.9} />
            </div>
          </div>

          {isDeptCompleted ? (
            /* تصميم إشعار اكتمال تحضير الدائرة 100% */
            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">{theme.subtitle}</p>
              <h3 className="text-2xl font-bold text-text-strong leading-snug">
                {activePopup.departmentName}
              </h3>

              <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-2 gap-3 text-right">
                <div className="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-500">وقت الاكتمال</p>
                    <p className="text-sm font-bold text-neutral-800">{formattedTime}</p>
                  </div>
                </div>

                <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-emerald-600 flex items-center justify-center shrink-0 shadow-xs">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-500">عدد الحاضرين</p>
                    <p className="text-sm font-bold text-neutral-800">
                      {activePopup.employeeCount
                        ? `${activePopup.employeeCount} موظف (100%)`
                        : 'مكتمل 100%'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* تصميم إشعار بصمة الموظف (حضور أو انصراف) */
            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">{theme.subtitle}</p>
              <h3 className="text-2xl font-bold text-text-strong leading-snug">
                {activePopup.employeeName || 'موظف'}
              </h3>

              <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                <div className="bg-neutral-50 border border-neutral-200/70 rounded-2xl p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-neutral-600 flex items-center justify-center shrink-0 shadow-xs">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-500">الدائرة</p>
                    <p className="text-xs font-bold text-neutral-800 truncate" title={activePopup.departmentName}>
                      {activePopup.departmentName}
                    </p>
                  </div>
                </div>

                <div className="bg-neutral-50 border border-neutral-200/70 rounded-2xl p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white text-neutral-600 flex items-center justify-center shrink-0 shadow-xs">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-500">الوقت</p>
                    <p className="text-sm font-bold text-neutral-800">{formattedTime}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* أزرار التفاعل السفلية (التالي / إغلاق) */}
          <div className="pt-2 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={dismissActivePopup}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#2A2E33] hover:bg-[#3a3f46] transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-95"
            >
              <span>{queueCount > 1 ? 'الإشعار التالي' : 'حسناً، إغلاق'}</span>
              {queueCount > 1 && <ChevronLeft className="w-3.5 h-3.5" />}
            </button>

            {queueCount > 1 && (
              <button
                type="button"
                onClick={dismissAllPopups}
                className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                إغلاق الكل ({queueCount})
              </button>
            )}
          </div>
        </div>

        {/* شريط التقدم التلقائي (7 ثوانٍ - يتوقف عند تمرير الماوس) */}
        <div className="h-1.5 w-full bg-neutral-100 overflow-hidden" aria-hidden="true">
          <div
            key={`bar-${activePopup.eventKey}`}
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
            className={`h-full animate-notif-progress ${theme.progressBar}`}
          />
        </div>
      </div>
    </div>
  )
}
