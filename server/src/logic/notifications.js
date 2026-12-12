/**
 * @file notifications.js
 * منطق رصد بصمات الحضور والانصراف وحساب اكتمال تحضير الدوائر (100% حضور)
 * واستخراج وقت اكتمال كل دائرة بشكل نقي بدون أي استدعاءات شبكة أو قاعدة بيانات.
 */

import { formatRiyadhTime, todayRiyadh, currentRiyadhTime } from './dates.js'
import { resolveEmployeeName, cleanName } from './names.js'
import { resolveDailyStatus, classifySinglePunch } from './status.js'

/**
 * تحويل تاريخ (YYYY-MM-DD) ووقت الرياض (HH:mm) إلى كائن Date فعلي (UTC)
 * @param {string} date
 * @param {string} hhmm
 * @returns {Date}
 */
export function toRiyadhTimestamp(date, hhmm) {
  const safeTime = /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : '00:00'
  const iso = `${date}T${safeTime}:00+03:00`
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

/**
 * فلترة وتجميع بصمات الموظفين اليومية ضمن الدوائر المفعّلة ونافذة البصمة المعتمدة.
 * يُرجع خريطة لكل موظف تحتوي على أول بصمة حضور (قبل 12:00) وآخر بصمة انصراف (12:00 فأكثر).
 *
 * @param {Object} params
 * @param {Array<any>} params.employees
 * @param {Array<any>} params.punches
 * @param {Array<string>} params.enabledDepartmentIds
 * @param {string} [params.punchWindowStart='06:00']
 * @param {string} [params.punchWindowEnd='17:00']
 * @returns {{ targetEmployees: Array<any>, employeePunchesMap: Map<string, { checkIn: string | null, checkOut: string | null }> }}
 */
export function groupEmployeeDailyPunches({
  employees = [],
  punches = [],
  enabledDepartmentIds = [],
  punchWindowStart = '06:00',
  punchWindowEnd = '17:00',
}) {
  const enabledSet = new Set(enabledDepartmentIds.map(String))

  const targetEmployees = employees.filter((emp) => {
    if (!emp || !emp.is_active) return false
    const deptId = emp.department?.id ? String(emp.department.id) : null
    return Boolean(deptId && enabledSet.has(deptId))
  })

  // تجميع أوقات البصمة حسب كود الموظف
  const rawTimesByCode = new Map()
  for (const p of punches) {
    if (!p || !p.employee_code || !p.punch_time) continue
    const code = String(p.employee_code).trim()
    const timeStr = formatRiyadhTime(p.punch_time)
    if (!timeStr) continue

    if (timeStr < punchWindowStart || timeStr > punchWindowEnd) {
      continue
    }

    if (!rawTimesByCode.has(code)) {
      rawTimesByCode.set(code, [])
    }
    rawTimesByCode.get(code).push(timeStr)
  }

  const employeePunchesMap = new Map()
  for (const emp of targetEmployees) {
    const code = String(emp.code || '').trim()
    const times = [...(rawTimesByCode.get(code) || [])].sort()

    let checkIn = null
    let checkOut = null

    for (const t of times) {
      const kind = classifySinglePunch(t)
      if (kind === 'checkIn') {
        // أول بصمة صباحية تمثل الحضور
        if (!checkIn) checkIn = t
      } else {
        // بصمة الانصراف (من 12:00 م فصاعداً)
        checkOut = t
      }
    }

    employeePunchesMap.set(String(emp.id), { checkIn, checkOut })
  }

  return { targetEmployees, employeePunchesMap }
}

/**
 * استخراج أحداث بصمات الحضور والانصراف لليوم المحدد
 *
 * @param {Object} params
 * @param {Array<any>} params.targetEmployees
 * @param {Map<string, { checkIn: string | null, checkOut: string | null }>} params.employeePunchesMap
 * @param {string} params.date
 * @returns {Array<any>}
 */
export function buildEmployeePunchEvents({ targetEmployees = [], employeePunchesMap, date }) {
  const events = []

  for (const emp of targetEmployees) {
    const empId = String(emp.id)
    const punchInfo = employeePunchesMap.get(empId)
    if (!punchInfo) continue

    const employeeName = resolveEmployeeName(emp)
    const departmentId = String(emp.department.id)
    const departmentName = cleanName(emp.department.name_ar) || cleanName(emp.department.name) || 'دائرة'

    if (punchInfo.checkIn) {
      events.push({
        eventKey: `${date}:check_in:${empId}`,
        date,
        type: 'check_in',
        employeeId: empId,
        employeeName,
        departmentId,
        departmentName,
        punchTime: punchInfo.checkIn,
        occurredAt: toRiyadhTimestamp(date, punchInfo.checkIn),
        employeeCount: null,
      })
    }

    if (punchInfo.checkOut) {
      events.push({
        eventKey: `${date}:check_out:${empId}`,
        date,
        type: 'check_out',
        employeeId: empId,
        employeeName,
        departmentId,
        departmentName,
        punchTime: punchInfo.checkOut,
        occurredAt: toRiyadhTimestamp(date, punchInfo.checkOut),
        employeeCount: null,
      })
    }
  }

  return events
}

/**
 * حساب حالة اكتمال تحضير كل دائرة (يشترط حضور 100% من جميع موظفي الدائرة)
 * واستخراج وقت الاكتمال (وقت بصمة آخر موظف أتم الحضور) وأحداث اكتمال الدوائر.
 *
 * @param {Object} params
 * @param {Array<any>} params.targetEmployees
 * @param {Array<any>} params.summaryRecords
 * @param {Map<string, { checkIn: string | null, checkOut: string | null }>} params.employeePunchesMap
 * @param {string} params.date
 * @param {string} [params.fallbackTime=currentRiyadhTime()]
 * @returns {{ departmentStatusMap: Record<string, { isCompleted: boolean, completedAt: string | null, remainingCount: number, presentCount: number, total: number }>, completionEvents: Array<any> }}
 */
export function computeDepartmentCompletions({
  targetEmployees = [],
  summaryRecords = [],
  employeePunchesMap,
  date,
  fallbackTime = currentRiyadhTime(),
}) {
  const summaryByEmpId = new Map()
  for (const rec of summaryRecords) {
    if (rec && rec.id) {
      summaryByEmpId.set(String(rec.id), rec)
    }
  }

  // تجميع الموظفين حسب الدائرة
  const deptGroups = new Map()
  for (const emp of targetEmployees) {
    const deptId = String(emp.department.id)
    if (!deptGroups.has(deptId)) {
      deptGroups.set(deptId, {
        id: deptId,
        name: cleanName(emp.department.name_ar) || cleanName(emp.department.name) || 'دائرة',
        employees: [],
      })
    }
    deptGroups.get(deptId).employees.push(emp)
  }

  const departmentStatusMap = {}
  const completionEvents = []

  for (const dept of deptGroups.values()) {
    const total = dept.employees.length
    if (total === 0) continue

    let presentCount = 0
    let latestCheckInTime = null

    for (const emp of dept.employees) {
      const empId = String(emp.id)
      const summaryRec = summaryByEmpId.get(empId) || null
      const { status } = resolveDailyStatus(summaryRec)

      if (status === 'present') {
        presentCount += 1
        const punchInfo = employeePunchesMap?.get(empId)
        if (punchInfo?.checkIn) {
          if (!latestCheckInTime || punchInfo.checkIn > latestCheckInTime) {
            latestCheckInTime = punchInfo.checkIn
          }
        }
      }
    }

    // شرط الاكتمال: حضور 100% من جميع موظفي الدائرة
    const isCompleted = total > 0 && presentCount === total
    const remainingCount = Math.max(0, total - presentCount)
    const completedAt = isCompleted ? latestCheckInTime || fallbackTime : null

    departmentStatusMap[dept.id] = {
      isCompleted,
      completedAt,
      remainingCount,
      presentCount,
      total,
    }

    if (isCompleted && completedAt) {
      // إضافة ثانية واحدة لطابع الاكتمال ليظهر دائماً بعد بصمة آخر موظف أكمل النصاب
      const completedDateObj = new Date(toRiyadhTimestamp(date, completedAt).getTime() + 1000)
      completionEvents.push({
        eventKey: `${date}:dept_completed:${dept.id}`,
        date,
        type: 'dept_completed',
        employeeId: null,
        employeeName: null,
        departmentId: dept.id,
        departmentName: dept.name,
        punchTime: completedAt,
        occurredAt: completedDateObj,
        employeeCount: total,
      })
    }
  }

  return { departmentStatusMap, completionEvents }
}

/**
 * الدالة الجامعة لبناء كافة أحداث اليوم وحالة اكتمال الدوائر
 *
 * @param {Object} params
 * @param {Array<any>} params.employees
 * @param {Array<any>} params.summaryRecords
 * @param {Array<any>} params.punches
 * @param {Array<string>} params.enabledDepartmentIds
 * @param {string} [params.date=todayRiyadh()]
 * @param {string} [params.punchWindowStart='06:00']
 * @param {string} [params.punchWindowEnd='17:00']
 * @param {string} [params.fallbackTime=currentRiyadhTime()]
 * @returns {{ events: Array<any>, departmentStatusMap: Record<string, any> }}
 */
export function buildDailyNotificationEvents({
  employees = [],
  summaryRecords = [],
  punches = [],
  enabledDepartmentIds = [],
  date = todayRiyadh(),
  punchWindowStart = '06:00',
  punchWindowEnd = '17:00',
  fallbackTime = currentRiyadhTime(),
}) {
  const { targetEmployees, employeePunchesMap } = groupEmployeeDailyPunches({
    employees,
    punches,
    enabledDepartmentIds,
    punchWindowStart,
    punchWindowEnd,
  })

  const punchEvents = buildEmployeePunchEvents({
    targetEmployees,
    employeePunchesMap,
    date,
  })

  const { departmentStatusMap, completionEvents } = computeDepartmentCompletions({
    targetEmployees,
    summaryRecords,
    employeePunchesMap,
    date,
    fallbackTime,
  })

  // ترتيب زمني تصاعدي (الأقدم أولاً) مع وضع اكتمال الدائرة بعد بصمة الموظف الأخير إذا تساوى الوقت
  const typePriority = { check_in: 1, dept_completed: 2, check_out: 3 }
  const events = [...punchEvents, ...completionEvents].sort((a, b) => {
    const diff = a.occurredAt.getTime() - b.occurredAt.getTime()
    if (diff !== 0) return diff
    return (typePriority[a.type] || 9) - (typePriority[b.type] || 9)
  })

  return { events, departmentStatusMap }
}
