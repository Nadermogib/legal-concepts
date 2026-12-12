/**
 * @file AppShell.jsx
 * هيكل التطبيق: القائمة الجانبية (قابلة للفتح والإغلاق) + ترويسة + محتوى الصفحة
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, Link } from 'react-router-dom'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { Menu, ShieldAlert } from 'lucide-react'
import Sidebar from './Sidebar.jsx'
import PageHeader from './PageHeader.jsx'
import PwaInstallPrompt from './PwaInstallPrompt.jsx'
import CenterNotificationOverlay from './CenterNotificationOverlay.jsx'
import NotificationsDrawer, { NotificationBellButton } from './NotificationsDrawer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useNotifications } from '../context/NotificationContext.jsx'
import { formatDate, todayRiyadhISO } from '../lib/format.js'

/** عنوان الترويسة لكل مسار (Q11: "تقرير البصمة" في العنوان و"تقارير البصمة" في القائمة) */
const TITLES = {
  '/': 'نظرة عامة',
  '/reports': 'تقرير البصمة',
  '/settings': 'الإعدادات',
}

export default function AppShell() {
  // حالة القائمة الجانبية مع استرجاع آخر وضع تم اختياره
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') return true
    const saved = localStorage.getItem('lc_sidebar_open')
    if (saved !== null) {
      return saved === 'true'
    }
    return window.innerWidth >= 1024
  })

  const { pathname } = useLocation()
  const { isEmergency } = useAuth()
  const { refreshNotifications, unreadCount } = useNotifications()
  const queryClient = useQueryClient()
  const isFetching = useIsFetching() > 0
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  const [lastUpdatedAt, setLastUpdatedAt] = useState(() => new Date())
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const refreshRef = useRef(null)

  // تتبع آخر وقت نجح فيه تحديث البيانات (تلقائياً أو يدوياً) لعرضه في الترويسة
  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event?.type === 'updated' && event?.action?.type === 'success') {
        setLastUpdatedAt(new Date())
      }
    })
    return () => unsubscribe()
  }, [queryClient])

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => {
      const next = !prev
      try {
        localStorage.setItem('lc_sidebar_open', String(next))
      } catch {
        // تجاهل أي قيود تخزين
      }
      return next
    })
  }, [])

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false)
    try {
      localStorage.setItem('lc_sidebar_open', 'false')
    } catch {
      // تجاهل
    }
  }, [])

  // دعم اختصار لوحة المفاتيح Ctrl+B / Cmd+B للتبديل السريع للقائمة
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B' || e.key === 'لا')) {
        e.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [toggleSidebar])

  // الصفحات تسجّل دالة تحديث خاصة بها (refresh=1)؛ وإلا نُبطل كل الاستعلامات
  const registerRefresh = useCallback((fn) => {
    refreshRef.current = fn
  }, [])

  const handleRefresh = async () => {
    try {
      setIsManualRefreshing(true)
      const tasks = [refreshNotifications()]
      if (refreshRef.current) tasks.push(refreshRef.current())
      else tasks.push(queryClient.invalidateQueries())
      await Promise.allSettled(tasks)
    } finally {
      setIsManualRefreshing(false)
    }
  }

  const title = TITLES[pathname] ?? ''
  const today = formatDate(todayRiyadhISO())

  return (
    <div className="min-h-screen flex bg-white overflow-x-clip">
      <Sidebar open={sidebarOpen} onClose={closeSidebar} />

      <div className="flex-1 min-w-0 flex flex-col transition-all duration-300">
        <div id="app-header" className="flex items-stretch border-b border-border-olive print:hidden min-w-0 w-full">
          {/* زر فتح وإغلاق القائمة الجانبية (متاح للسطح المكتبي والجوال) */}
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? 'إغلاق القائمة الجانبية' : 'فتح القائمة الجانبية'}
            aria-controls="app-sidebar"
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'إغلاق القائمة الجانبية (Ctrl+B)' : 'فتح القائمة الجانبية (Ctrl+B)'}
            className="shrink-0 w-11 sm:w-14 bg-white hover:bg-neutral-50 flex items-center justify-center text-brand-gray hover:text-neutral-800 transition-colors cursor-pointer select-none group border-l border-neutral-100"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-200 group-hover:scale-110" strokeWidth={1.75} />
          </button>

          <PageHeader
            className="flex-1 min-w-0 !border-b-0"
            title={title}
            date={today}
            lastUpdatedAt={lastUpdatedAt}
            isRefreshing={isFetching || isManualRefreshing}
            onRefresh={handleRefresh}
            actions={
              <NotificationBellButton
                unreadCount={unreadCount}
                isOpen={notificationsOpen}
                onClick={() => setNotificationsOpen((prev) => !prev)}
              />
            }
          />
        </div>

        {/* تنبيه خاص بحساب الطوارئ */}
        {isEmergency && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-amber-950 text-xs print:hidden animate-in fade-in">
            <div className="flex items-start sm:items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>تنبيه الأمان:</strong> تم تسجيل الدخول بواسطة <strong>حساب الطوارئ الاحتياطي (0000000000)</strong>. يمكنك تعيين كلمة مرور جديدة للحساب الأساسي من صفحة الإعدادات دون الحاجة لكلمة المرور السابقة.
              </span>
            </div>
            <Link
              to="/settings"
              className="self-start sm:self-auto shrink-0 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg text-xs transition-colors shadow-sm"
            >
              إلى الإعدادات
            </Link>
          </div>
        )}

        <main className="flex-1 min-w-0 px-4 sm:px-8 py-6">
          <Outlet context={{ registerRefresh }} />
        </main>
      </div>

      {/* تنبيه واقتراح تثبيت التطبيق على سطح المكتب أو الجوال (PWA) */}
      <PwaInstallPrompt />

      {/* إشعار منتصف الشاشة الفوري لبصمات الموظفين واكتمال الدوائر */}
      <CenterNotificationOverlay />

      {/* لوحة عرض الإشعارات اليومية الفائتة والجديدة */}
      <NotificationsDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      />
    </div>
  )
}
