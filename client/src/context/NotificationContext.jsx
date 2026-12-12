/**
 * @file NotificationContext.jsx
 * سياق الإشعارات العالمي لتطبيق المفاهيم القانونية:
 * - يجلب إشعارات اليوم فقط تلقائياً كل دقيقتين من أي صفحة
 * - يميّز بين الإشعارات الفائتة السابقة (توضع في الجرس) والأحداث الجديدة الحية (تُدفع لمنتصف الشاشة)
 * - يدير طابور عرض متسلسل للإشعارات في منتصف الشاشة مع تشغيل نغمة التنبيه الهادئة
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getTodayNotifications, markNotificationsRead } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'
import { AUTO_REFRESH_INTERVAL_MS } from '../lib/queryClient.js'
import { todayRiyadhISO } from '../lib/format.js'
import { playNotificationChime, unlockAudioOnFirstInteraction } from '../lib/sound.js'

const NotificationContext = createContext(null)

const SEEN_STORAGE_PREFIX = 'lc_seen_center_notifs:'
const SOUND_PREF_KEY = 'lc_notif_sound_enabled'

export const NOTIFICATIONS_KEYS = {
  today: (date) => ['notifications', 'today', date],
}

function loadSeenSetForDate(date) {
  try {
    const raw = localStorage.getItem(`${SEEN_STORAGE_PREFIX}${date}`)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? new Set(parsed) : new Set()
  } catch {
    return new Set()
  }
}

function saveSeenSetForDate(date, set) {
  try {
    // تنظيف مفاتيح الأيام السابقة حتى لا يتراكم التخزين المحلي
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith(SEEN_STORAGE_PREFIX) && k !== `${SEEN_STORAGE_PREFIX}${date}`) {
        localStorage.removeItem(k)
      }
    }
    localStorage.setItem(`${SEEN_STORAGE_PREFIX}${date}`, JSON.stringify(Array.from(set)))
  } catch {
    // تجاهل أي قيود للتخزين المحلي
  }
}

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const todayDate = todayRiyadhISO()

  // حالة تفعيل صوت التنبيه (مفعّلة افتراضياً بناءً على رغبة العميل)
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(SOUND_PREF_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })

  // طابور إشعارات منتصف الشاشة
  const [centerQueue, setCenterQueue] = useState([])
  const [isRefreshingManual, setIsRefreshingManual] = useState(false)

  // مراجع لتتبع أول جلب في الجلسة والأحداث التي سبق رصدها
  const sessionInitializedDateRef = useRef(null)
  const seenKeysRef = useRef(loadSeenSetForDate(todayDate))
  const transitionTimerRef = useRef(null)
  const lastChimedKeyRef = useRef(null)

  // فك قفل الصوت في المتصفح عند أول تفاعل
  useEffect(() => {
    return unlockAudioOnFirstInteraction()
  }, [])

  // تنظيف مؤقتات الانتقال عند الإغلاق
  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current)
    }
  }, [])

  // تنظيف الطابور عند تسجيل الخروج
  useEffect(() => {
    if (!isAuthenticated) {
      setCenterQueue([])
      sessionInitializedDateRef.current = null
      lastChimedKeyRef.current = null
    }
  }, [isAuthenticated])

  // استعلام إشعارات اليوم كل دقيقتين
  const query = useQuery({
    queryKey: NOTIFICATIONS_KEYS.today(todayDate),
    queryFn: () => getTodayNotifications(),
    enabled: isAuthenticated,
    refetchInterval: AUTO_REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: true,
    staleTime: 45_000,
  })

  const data = query.data
  const notifications = useMemo(() => data?.notifications || [], [data])
  const unreadCount = data?.unreadCount ?? 0
  const departmentStatusMap = useMemo(() => data?.departmentStatusMap || {}, [data])
  const responseDate = data?.date || todayDate

  // اكتشاف الأحداث الجديدة ودفعها إلى طابور منتصف الشاشة (بترتيب حدوثها الزمني)
  useEffect(() => {
    if (!isAuthenticated || !data || !Array.isArray(data.notifications)) return

    const activeDate = data.date || todayDate
    const list = data.notifications

    // عند تغيّر اليوم أو أول تحميل للجلسة:
    // نُخفي بصمات الصباح السابقة عن منتصف الشاشة (تبقى متاحة في زر الجرس كإشعارات فائتة)
    if (sessionInitializedDateRef.current !== activeDate) {
      const merged = loadSeenSetForDate(activeDate)
      for (const item of list) {
        if (item?.eventKey) merged.add(item.eventKey)
      }
      seenKeysRef.current = merged
      saveSeenSetForDate(activeDate, merged)
      sessionInitializedDateRef.current = activeDate
      return
    }

    // في التحديثات اللاحقة (كل دقيقتين أو عند التحديث اليدوي): نلتقط أي حدث لم يُرصد من قبل
    const newlyArrived = list.filter(
      (item) => item?.eventKey && !seenKeysRef.current.has(item.eventKey)
    )

    if (newlyArrived.length > 0) {
      for (const item of newlyArrived) {
        seenKeysRef.current.add(item.eventKey)
      }
      saveSeenSetForDate(activeDate, seenKeysRef.current)

      // ترتيب تصاعدي (الأقدم أولاً) ليظهر حضور الموظف أولاً ثم إشعار اكتمال الدائرة بعده
      const chronological = [...newlyArrived].sort(
        (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
      )

      setCenterQueue((prev) => {
        const existingKeys = new Set(prev.map((p) => p.eventKey))
        const filtered = chronological.filter((item) => !existingKeys.has(item.eventKey))
        return filtered.length > 0 ? [...prev, ...filtered] : prev
      })
    }
  }, [isAuthenticated, data, todayDate])

  // تشغيل النغمة الهادئة عند تصدّر إشعار جديد في منتصف الشاشة
  const activePopup = centerQueue[0] || null
  useEffect(() => {
    if (!activePopup) {
      lastChimedKeyRef.current = null
      return
    }
    if (soundEnabled && lastChimedKeyRef.current !== activePopup.eventKey) {
      lastChimedKeyRef.current = activePopup.eventKey
      playNotificationChime(activePopup.type)
    }
  }, [activePopup, soundEnabled])

  // إغلاق الإشعار الحالي والانتقال سلساً للتالي في الطابور
  const dismissActivePopup = useCallback(() => {
    setCenterQueue((prev) => {
      if (prev.length === 0) return prev
      const [, ...rest] = prev
      return rest
    })
  }, [])

  // إغلاق جميع الإشعارات المنتظرة في الطابور
  const dismissAllPopups = useCallback(() => {
    setCenterQueue([])
  }, [])

  // تبديل تفعيل/كتم صوت الإشعارات
  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SOUND_PREF_KEY, String(next))
      } catch {
        // تجاهل
      }
      if (next) {
        playNotificationChime('check_in')
      }
      return next
    })
  }, [])

  // تحديث فوري للإشعارات (يتجاوز كاش الخادم)
  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return null
    try {
      setIsRefreshingManual(true)
      const fresh = await getTodayNotifications({ refresh: true })
      queryClient.setQueryData(NOTIFICATIONS_KEYS.today(todayDate), fresh)
      return fresh
    } finally {
      setIsRefreshingManual(false)
    }
  }, [isAuthenticated, queryClient, todayDate])

  // تحديد إشعارات اليوم كمقروءة مع تحديث فوري متفائل للواجهة
  const markAsRead = useCallback(
    async (eventKeys = null) => {
      if (!isAuthenticated) return
      const keySet = Array.isArray(eventKeys) && eventKeys.length > 0 ? new Set(eventKeys) : null

      // تحديث متفائل فوري في كاش React Query
      queryClient.setQueryData(NOTIFICATIONS_KEYS.today(todayDate), (old) => {
        if (!old || !Array.isArray(old.notifications)) return old
        const updatedList = old.notifications.map((n) => {
          if (!keySet || keySet.has(n.eventKey)) {
            return { ...n, isRead: true }
          }
          return n
        })
        const nextUnread = updatedList.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0)
        return {
          ...old,
          notifications: updatedList,
          unreadCount: nextUnread,
        }
      })

      try {
        await markNotificationsRead({
          eventKeys: keySet ? Array.from(keySet) : undefined,
          date: responseDate,
        })
      } catch (err) {
        // في حال الفشل، نعيد مزامنة الحالة من الخادم
        queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEYS.today(todayDate) })
      }
    },
    [isAuthenticated, queryClient, todayDate, responseDate]
  )

  const value = useMemo(
    () => ({
      date: responseDate,
      notifications,
      unreadCount,
      departmentStatusMap,
      isLoading: query.isLoading,
      isFetching: query.isFetching || isRefreshingManual,
      isError: query.isError,
      error: query.error,
      activePopup,
      queueCount: centerQueue.length,
      dismissActivePopup,
      dismissAllPopups,
      soundEnabled,
      toggleSound,
      refreshNotifications,
      markAsRead,
    }),
    [
      responseDate,
      notifications,
      unreadCount,
      departmentStatusMap,
      query.isLoading,
      query.isFetching,
      isRefreshingManual,
      query.isError,
      query.error,
      activePopup,
      centerQueue.length,
      dismissActivePopup,
      dismissAllPopups,
      soundEnabled,
      toggleSound,
      refreshNotifications,
      markAsRead,
    ]
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) {
    throw new Error('يجب استخدام useNotifications داخل نطاق <NotificationProvider>')
  }
  return ctx
}
