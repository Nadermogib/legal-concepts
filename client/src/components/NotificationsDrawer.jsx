/**
 * @file NotificationsDrawer.jsx
 * زر جرس الإشعارات اليومية في الترويسة + لوحة/درج عرض الإشعارات اليومية (الجديدة والفائتة فقط)
 * مع تفاصيل الحضور والانصراف واكتمال الدوائر، وفلاتر التصفية، وتحديد المقروء.
 */

import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  X,
  Fingerprint,
  LogOut,
  CheckCircle2,
  Building2,
  Clock,
  CheckCheck,
  Volume2,
  VolumeX,
  RefreshCw,
  Users,
  Sparkles,
} from 'lucide-react'
import { useNotifications } from '../context/NotificationContext.jsx'
import { formatDate, formatTime12 } from '../lib/format.js'

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'unread', label: 'غير مقروء' },
  { id: 'check_in', label: 'حضور' },
  { id: 'check_out', label: 'انصراف' },
  { id: 'dept_completed', label: 'اكتمال دوائر' },
]

/**
 * زر أيقونة الإشعارات في ترويسة الصفحة
 */
export function NotificationBellButton({ onClick, unreadCount = 0, isOpen = false }) {
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`إشعارات اليوم (${unreadCount} غير مقروء)`}
      aria-expanded={isOpen}
      title="إشعارات اليوم (الجديدة والفائتة)"
      className={`relative group inline-flex items-center justify-center w-10 h-10 sm:w-[50px] sm:h-[50px] shrink-0 rounded-card border transition-all duration-200 select-none cursor-pointer shadow-sm ${
        isOpen
          ? 'bg-[#2A2E33] text-white border-[#2A2E33]'
          : unreadCount > 0
          ? 'bg-amber-50/90 hover:bg-amber-100/90 text-amber-800 border-amber-300/80 hover:-translate-y-0.5'
          : 'bg-white hover:bg-neutral-50 text-brand-gray hover:text-neutral-800 border-neutral-300 hover:-translate-y-0.5'
      }`}
    >
      <Bell
        className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200 ${
          unreadCount > 0 && !isOpen ? 'group-hover:rotate-12' : ''
        }`}
        strokeWidth={2}
      />

      {unreadCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] sm:min-w-[22px] sm:h-[22px] px-1 sm:px-1.5 rounded-full bg-rose-600 text-white text-[10px] sm:text-[11px] font-bold flex items-center justify-center shadow-md ring-2 ring-white">
          {badgeText}
        </span>
      )}
    </button>
  )
}

/**
 * عنصر إشعار فردي داخل قائمة إشعارات اليوم
 */
function NotificationItemCard({ item, onMarkRead }) {
  const isCheckIn = item.type === 'check_in'
  const isCheckOut = item.type === 'check_out'
  const isDeptCompleted = item.type === 'dept_completed'

  const styleMap = isDeptCompleted
    ? {
        iconBg: 'bg-amber-100 text-amber-700',
        badge: 'bg-amber-100 text-amber-900 border-amber-200',
        badgeLabel: 'اكتمال دائرة 100%',
        bar: 'bg-amber-500',
        Icon: CheckCircle2,
      }
    : isCheckOut
    ? {
        iconBg: 'bg-sky-100 text-[#2471A3]',
        badge: 'bg-sky-50 text-[#2471A3] border-sky-200',
        badgeLabel: 'بصمة انصراف',
        bar: 'bg-[#2471A3]',
        Icon: LogOut,
      }
    : {
        iconBg: 'bg-emerald-100 text-[#1E8C5A]',
        badge: 'bg-emerald-50 text-[#1E8C5A] border-emerald-200',
        badgeLabel: 'بصمة حضور',
        bar: 'bg-[#1E8C5A]',
        Icon: Fingerprint,
      }

  const { Icon } = styleMap
  const timeFormatted = formatTime12(item.punchTime)

  return (
    <div
      onClick={() => {
        if (!item.isRead && onMarkRead) onMarkRead(item.eventKey)
      }}
      className={`relative rounded-2xl border p-4 transition-all duration-200 overflow-hidden ${
        !item.isRead
          ? 'bg-amber-50/35 border-amber-200/90 hover:border-amber-300 shadow-xs cursor-pointer'
          : 'bg-white border-neutral-200/80 hover:border-neutral-300'
      }`}
    >
      {/* شريط جانبي ملون للحالة */}
      <span
        className={`absolute right-0 top-3 bottom-3 w-1 rounded-l-full ${styleMap.bar}`}
        aria-hidden="true"
      />

      <div className="flex items-start gap-3 pr-2">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${styleMap.iconBg}`}
        >
          <Icon className="w-5 h-5" strokeWidth={2} />
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          {/* الصف العلوي: الشارة + نقطة غير مقروء + الوقت */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${styleMap.badge}`}
              >
                {isDeptCompleted && <Sparkles className="w-3 h-3 text-amber-600" />}
                <span>{styleMap.badgeLabel}</span>
              </span>

              {!item.isRead && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full"
                  title="إشعار غير مقروء"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  <span>جديد / فائت</span>
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-bold text-neutral-600 shrink-0">
              <Clock className="w-3.5 h-3.5 text-neutral-400" />
              <span>{timeFormatted}</span>
            </span>
          </div>

          {/* نص التفاصيل */}
          {isDeptCompleted ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-text-strong leading-snug">
                {item.departmentName}
              </p>
              <p className="text-xs text-neutral-600 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  اكتمل حضور جميع الموظفين
                  {item.employeeCount ? ` (${item.employeeCount} موظف)` : ''} في الساعة {timeFormatted}
                </span>
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-bold text-text-strong leading-snug">
                {item.employeeName || 'موظف'}
              </p>
              <p className="text-xs text-neutral-600">
                {isCheckIn
                  ? 'قام بتسجيل بصمة الحضور'
                  : isCheckOut
                  ? 'قام بتسجيل بصمة الانصراف'
                  : 'سجّل بصمة'}
              </p>
              <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 pt-0.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span className="truncate">{item.departmentName}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * لوحة/درج الإشعارات اليومية (تفتح من زر الجرس في الترويسة)
 */
export default function NotificationsDrawer({ isOpen, onClose }) {
  const {
    date,
    notifications,
    unreadCount,
    isLoading,
    isFetching,
    soundEnabled,
    toggleSound,
    refreshNotifications,
    markAsRead,
  } = useNotifications()

  const [activeFilter, setActiveFilter] = useState('all')

  // إغلاق الدرج بزر Escape
  useEffect(() => {
    if (!isOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  // حساب العدادات لكل فلتر
  const counts = useMemo(() => {
    const map = {
      all: notifications.length,
      unread: 0,
      check_in: 0,
      check_out: 0,
      dept_completed: 0,
    }
    for (const n of notifications) {
      if (!n.isRead) map.unread += 1
      if (n.type && map[n.type] !== undefined) {
        map[n.type] += 1
      }
    }
    return map
  }, [notifications])

  // تصفية القائمة حسب الفلتر النشط
  const filteredList = useMemo(() => {
    if (activeFilter === 'all') return notifications
    if (activeFilter === 'unread') return notifications.filter((n) => !n.isRead)
    return notifications.filter((n) => n.type === activeFilter)
  }, [notifications, activeFilter])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مركز الإشعارات اليومية"
      className="fixed inset-0 z-[65] flex justify-end print:hidden"
    >
      {/* خلفية معتمة خفيفة */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/30 backdrop-blur-[2px] transition-opacity"
        aria-hidden="true"
      />

      {/* اللوحة المنزلقة من جهة اليسار */}
      <aside className="relative z-10 w-full max-w-md h-full bg-[#F8F9FA] shadow-2xl border-r border-neutral-200 flex flex-col animate-in slide-in-from-left duration-200">
        {/* ترويسة اللوحة */}
        <div className="bg-white px-5 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2A2E33] text-white flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-text-strong">إشعارات اليوم</h2>
                {unreadCount > 0 ? (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-700">
                    {unreadCount} غير مقروء
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700">
                    الكل مقروء
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">{formatDate(date)}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'كتم صوت التنبيهات' : 'تفعيل صوت التنبيهات'}
              aria-label={soundEnabled ? 'كتم صوت التنبيهات' : 'تفعيل صوت التنبيهات'}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                soundEnabled
                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                  : 'text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة الإشعارات"
              className="p-2 rounded-xl text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* شريط الفلاتر والإجراءات */}
        <div className="bg-white px-5 py-3 border-b border-neutral-200/80 space-y-3">
          {/* أزرار التصفية */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {FILTERS.map((f) => {
              const isActive = activeFilter === f.id
              const count = counts[f.id] ?? 0
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#2A2E33] text-white shadow-xs'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-neutral-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* أزرار التحديث وتحديد المقروء */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => refreshNotifications()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 text-neutral-600 hover:text-neutral-900 font-medium py-1 px-2 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>{isFetching ? 'جارٍ الفحص...' : 'فحص التحديثات الآن'}</span>
            </button>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAsRead()}
                className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 font-bold py-1 px-3 rounded-lg transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>تحديد الكل كمقروء</span>
              </button>
            )}
          </div>
        </div>

        {/* قائمة الإشعارات اليومية */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-2xl bg-white border border-neutral-200 animate-pulse"
                />
              ))}
            </div>
          ) : filteredList.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-neutral-200/70 text-neutral-400 flex items-center justify-center mb-3">
                <Bell className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-text-strong">
                {activeFilter === 'unread'
                  ? 'لا توجد إشعارات غير مقروءة اليوم'
                  : 'لا توجد إشعارات مسجّلة في هذا التصنيف اليوم'}
              </p>
              <p className="text-xs text-neutral-500 mt-1 max-w-xs leading-relaxed">
                عند تسجيل أي بصمة حضور أو انصراف أو اكتمال تحضير أي دائرة خلال اليوم ستظهر كافة التفاصيل هنا تلقائياً.
              </p>
            </div>
          ) : (
            filteredList.map((item) => (
              <NotificationItemCard
                key={item.eventKey}
                item={item}
                onMarkRead={(eventKey) => markAsRead([eventKey])}
              />
            ))
          )}
        </div>

        {/* تذييل اللوحة */}
        <div className="bg-white px-5 py-3 border-t border-neutral-200 text-center">
          <p className="text-[11px] text-neutral-500">
            تعرض هذه القائمة إشعارات اليوم فقط (الجديدة والفائتة) وتتحدّث تلقائياً كل دقيقتين
          </p>
        </div>
      </aside>
    </div>
  )
}
