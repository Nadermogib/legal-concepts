/**
 * @file authRoutes.js
 * مسارات المصادقة: تسجيل الدخول، فحص الملف الشخصي، وتغيير كلمة المرور
 */

import { Router } from 'express'
import { loginUser, changeCredentials } from '../services/authService.js'

const router = Router()

/**
 * تسجيل الدخول
 * POST /api/auth/login
 */
router.post('/auth/login', async (req, res, next) => {
  try {
    const { phone, password } = req.body || {}
    const result = await loginUser(phone, password)
    res.status(200).json(result)
  } catch (err) {
    next(err)
  }
})

/**
 * فحص بيانات المستخدم الحالي
 * GET /api/auth/me
 */
router.get('/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'مطلوب تسجيل الدخول للوصول إلى هذا المورد',
      },
    })
  }
  res.status(200).json({ user: req.user })
})

/**
 * تغيير كلمة المرور ورقم الجوال
 * POST /api/auth/change-password
 */
router.post('/auth/change-password', async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'مطلوب تسجيل الدخول لتغيير كلمة المرور',
        },
      })
    }

    const { currentPassword, newPhone, newPassword } = req.body || {}
    const result = await changeCredentials({
      currentUserId: req.user.id,
      isEmergencyUser: req.user.isEmergency === true,
      currentPassword,
      newPhone,
      newPassword,
    })

    res.status(200).json(result)
  } catch (err) {
    next(err)
  }
})

export default router

