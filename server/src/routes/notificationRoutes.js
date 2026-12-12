/**
 * @file notificationRoutes.js
 * مسارات الـ API للإشعارات اليومية:
 * - GET /api/notifications/today : جلب إشعارات اليوم فقط + حالة اكتمال الدوائر
 * - POST /api/notifications/read : تحديد الإشعارات كمقروءة
 */

import { Router } from 'express'
import { todayRiyadh, validateDateRange } from '../logic/dates.js'
import {
  syncAndGetDailyNotifications,
  markNotificationsAsRead,
} from '../services/notificationService.js'

const router = Router()

/**
 * GET /api/notifications/today
 * مزامنة واسترجاع إشعارات اليوم فقط (بصمات الحضور/الانصراف واكتمال الدوائر)
 */
router.get('/notifications/today', async (req, res, next) => {
  try {
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true'
    const targetDate = req.query.date ? String(req.query.date).trim() : todayRiyadh()

    if (req.query.date) {
      const validation = validateDateRange(targetDate, targetDate)
      if (!validation.valid) {
        return res.status(400).json({
          error: {
            code: 'INVALID_DATE',
            message: validation.error,
          },
        })
      }
    }

    const userId = req.user?.id || null
    const result = await syncAndGetDailyNotifications({
      userId,
      date: targetDate,
      refresh,
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

/**
 * POST /api/notifications/read
 * تحديد الإشعارات اليومية (الكل أو محدد) كمقروءة للمستخدم الحالي
 */
router.post('/notifications/read', async (req, res, next) => {
  try {
    const userId = req.user?.id || 'anonymous'
    const { eventKeys = null, date } = req.body || {}
    const targetDate = date ? String(date).trim() : todayRiyadh()

    const result = await markNotificationsAsRead({
      userId,
      eventKeys: Array.isArray(eventKeys) ? eventKeys : null,
      date: targetDate,
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

export default router
