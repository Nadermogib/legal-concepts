/**
 * @file notificationService.js
 * خدمة مزامنة وجلب الإشعارات اليومية (بصمات الحضور والانصراف واكتمال الدوائر)
 * مع تخزينها في MongoDB لمنع التكرار، ودعم ذاكرة احتياطية عند غياب الاتصال بقاعدة البيانات.
 */

import mongoose from 'mongoose'
import { DailyNotification } from '../models/DailyNotification.js'
import { jisrApi } from '../jisr/api.js'
import { config } from '../config.js'
import { getEnabledDepartmentIds } from './settingsService.js'
import { todayRiyadh } from '../logic/dates.js'
import { checkIsOffDay } from '../logic/status.js'
import { buildDailyNotificationEvents } from '../logic/notifications.js'

// ذاكرة احتياطية عند عدم توفر اتصال بقاعدة البيانات
const memoryNotificationsByDate = new Map()

function getMemoryDayMap(date) {
  if (!memoryNotificationsByDate.has(date)) {
    memoryNotificationsByDate.set(date, new Map())
  }
  return memoryNotificationsByDate.get(date)
}

/**
 * تحويل مستند الإشعار إلى صيغة نظيفة وموحدة للواجهة
 */
function toNotificationDto(doc, userId) {
  const uid = userId ? String(userId) : null
  const readBy = Array.isArray(doc.readBy) ? doc.readBy : []
  const occurredAt =
    doc.occurredAt instanceof Date ? doc.occurredAt.toISOString() : String(doc.occurredAt || '')

  return {
    id: doc._id ? String(doc._id) : doc.eventKey,
    eventKey: doc.eventKey,
    date: doc.date,
    type: doc.type,
    employeeId: doc.employeeId || null,
    employeeName: doc.employeeName || null,
    departmentId: String(doc.departmentId),
    departmentName: doc.departmentName,
    punchTime: doc.punchTime,
    occurredAt,
    employeeCount: doc.employeeCount ?? null,
    isRead: Boolean(uid && readBy.includes(uid)),
  }
}

/**
 * مزامنة أحداث اليوم من جسر وحفظ الجديد منها في قاعدة البيانات ثم إرجاع إشعارات اليوم فقط
 *
 * @param {Object} [options={}]
 * @param {string} [options.userId] معرف المستخدم الحالي لحساب حالة القراءة
 * @param {string} [options.date=todayRiyadh()] تاريخ اليوم بتوقيت الرياض
 * @param {boolean} [options.refresh=false] تجاوز الكاش وجلب بيانات حية
 * @param {any} [options.model=DailyNotification]
 */
export async function syncAndGetDailyNotifications({
  userId = null,
  date = todayRiyadh(),
  refresh = false,
  model = DailyNotification,
} = {}) {
  // 1. جلب الموظفين النشطين والدوائر المفعّلة
  const employeesResult = await jisrApi.getEmployees({ refresh })
  const employees = employeesResult.employees || []
  const enabledDepartmentIds = await getEnabledDepartmentIds({ employees })

  // 2. جلب ملخص الحضور وبصمات اليوم بالتوازي
  const [summaryResult, logsResult] = await Promise.all([
    jisrApi.getAttendanceSummary({ from: date, to: date, refresh }),
    jisrApi.getAttendanceLogs({ date, refresh }),
  ])

  const summaryRecords = summaryResult.records || []
  const punches = logsResult.punches || []
  const isOffDay = checkIsOffDay(date, summaryRecords)

  // 3. بناء أحداث اليوم وحالة اكتمال الدوائر
  const { events, departmentStatusMap } = buildDailyNotificationEvents({
    employees,
    summaryRecords: isOffDay ? [] : summaryRecords,
    punches: isOffDay ? [] : punches,
    enabledDepartmentIds,
    date,
    punchWindowStart: config.workday.punchWindowStart,
    punchWindowEnd: config.workday.punchWindowEnd,
  })

  // في أيام العطلة لا نُصدر أحداث اكتمال دوائر
  const filteredEvents = isOffDay
    ? events.filter((e) => e.type !== 'dept_completed')
    : events

  const useDb = model !== DailyNotification || mongoose.connection.readyState === 1

  let docs = []

  if (useDb) {
    try {
      // حفظ الأحداث الجديدة فقط باستخدام upsert + $setOnInsert لمنع أي تكرار
      if (filteredEvents.length > 0) {
        const ops = filteredEvents.map((evt) => ({
          updateOne: {
            filter: { eventKey: evt.eventKey },
            update: {
              $setOnInsert: {
                eventKey: evt.eventKey,
                date: evt.date,
                type: evt.type,
                employeeId: evt.employeeId,
                employeeName: evt.employeeName,
                departmentId: evt.departmentId,
                departmentName: evt.departmentName,
                punchTime: evt.punchTime,
                occurredAt: evt.occurredAt,
                employeeCount: evt.employeeCount,
                readBy: [],
              },
            },
            upsert: true,
          },
        }))

        await model.bulkWrite(ops, { ordered: false })
      }

      // جلب إشعارات اليوم فقط مرتبة من الأحدث للأقدم
      docs = await model.find({ date }).sort({ occurredAt: -1, createdAt: -1 }).lean()
    } catch (err) {
      console.warn(`[Notifications] تعذر مزامنة قاعدة البيانات (${err.message})، التحويل للذاكرة الاحتياطية`)
      docs = syncToMemory(date, filteredEvents)
    }
  } else {
    docs = syncToMemory(date, filteredEvents)
  }

  const notifications = docs.map((d) => toNotificationDto(d, userId))
  const unreadCount = notifications.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0)

  const isStale = Boolean(employeesResult.stale || summaryResult.stale || logsResult.stale)
  const generatedAt =
    logsResult.generatedAt || summaryResult.generatedAt || new Date().toISOString()

  return {
    date,
    isOffDay,
    generatedAt,
    stale: isStale,
    unreadCount,
    notifications,
    departmentStatusMap,
  }
}

/**
 * مزامنة احتياطية في الذاكرة عندما تكون قاعدة البيانات غير متصلة
 */
function syncToMemory(date, events) {
  const dayMap = getMemoryDayMap(date)
  for (const evt of events) {
    if (!dayMap.has(evt.eventKey)) {
      dayMap.set(evt.eventKey, {
        ...evt,
        readBy: [],
      })
    }
  }
  return Array.from(dayMap.values()).sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
  )
}

/**
 * تحديد الإشعارات اليومية كمقروءة للمستخدم الحالي
 *
 * @param {Object} params
 * @param {string} params.userId
 * @param {string[]} [params.eventKeys] إذا حُددت تُعلّم هذه الإشعارات فقط، وإلا جميع إشعارات اليوم
 * @param {string} [params.date=todayRiyadh()]
 * @param {any} [params.model=DailyNotification]
 */
export async function markNotificationsAsRead({
  userId,
  eventKeys = null,
  date = todayRiyadh(),
  model = DailyNotification,
}) {
  if (!userId) {
    return { success: true, markedCount: 0 }
  }
  const uid = String(userId)

  const hasSpecificKeys = Array.isArray(eventKeys) && eventKeys.length > 0
  const useDb = model !== DailyNotification || mongoose.connection.readyState === 1

  if (useDb) {
    try {
      const filter = hasSpecificKeys
        ? { date, eventKey: { $in: eventKeys.map(String) } }
        : { date }

      const result = await model.updateMany(filter, { $addToSet: { readBy: uid } })
      return {
        success: true,
        markedCount: result.modifiedCount ?? result.nModified ?? 0,
      }
    } catch (err) {
      console.warn(`[Notifications] تعذر تحديث حالة القراءة في قاعدة البيانات (${err.message})`)
    }
  }

  // الذاكرة الاحتياطية
  const dayMap = getMemoryDayMap(date)
  let count = 0
  for (const doc of dayMap.values()) {
    if (hasSpecificKeys && !eventKeys.includes(doc.eventKey)) continue
    if (!doc.readBy.includes(uid)) {
      doc.readBy.push(uid)
      count += 1
    }
  }

  return { success: true, markedCount: count }
}
