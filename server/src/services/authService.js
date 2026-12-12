/**
 * @file authService.js
 * خدمة المصادقة والتحقق من الحسابات وكلمات المرور وإصدار JWT
 */

import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Admin } from '../models/Admin.js'
import { config } from '../config.js'

/**
 * تحويل الأرقام العربية/الفارسية إلى أرقام إنجليزية موحدة وتنظيف الفراغات
 * @param {string} str
 * @returns {string}
 */
export function normalizeDigits(str) {
  if (!str) return ''
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
  const persianNumerals = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  let res = String(str).trim()
  for (let i = 0; i < 10; i++) {
    res = res.replaceAll(arabicNumerals[i], String(i))
    res = res.replaceAll(persianNumerals[i], String(i))
  }
  return res.replace(/\s+/g, '')
}

/**
 * إنشاء الرمز المشفر (JWT)
 */
export function signToken(payload) {
  return jwt.sign(payload, config.auth.jwtSecret, { expiresIn: '30d' })
}

/**
 * التحقق من صحة الرمز (JWT)
 */
export function verifyToken(token) {
  return jwt.verify(token, config.auth.jwtSecret)
}

/**
 * بذر الحساب الإداري الافتراضي عند أول تشغيل لقاعدة البيانات
 */
export async function seedDefaultAdmin() {
  try {
    const count = await Admin.countDocuments()
    if (count === 0) {
      const defaultPhone = normalizeDigits(config.auth.defaultPhone)
      const defaultPassword = config.auth.defaultPassword
      const salt = await bcrypt.genSalt(10)
      const passwordHash = await bcrypt.hash(defaultPassword, salt)

      await Admin.create({
        phone: defaultPhone,
        passwordHash,
        name: 'مدير المفاهيم القانونية',
        role: 'admin',
      })
      console.log(`[Auth] تم إنشاء الحساب الإداري الافتراضي بنجاح (الهاتف: ${defaultPhone})`)
    }
  } catch (err) {
    console.error('[Auth] تنبيه: فشل التحقق من الحساب الافتراضي أو إنشائه:', err.message)
  }
}

/**
 * تسجيل الدخول
 * @param {string} rawPhone
 * @param {string} password
 */
export async function loginUser(rawPhone, password) {
  const phone = normalizeDigits(rawPhone)

  if (!phone || !password) {
    const error = new Error('يرجى إدخال رقم الجوال وكلمة المرور')
    error.status = 400
    error.code = 'MISSING_CREDENTIALS'
    throw error
  }

  // 1. فحص حساب الطوارئ الرئيسي (Master Emergency Fallback)
  const emergencyPhone = normalizeDigits(config.auth.emergencyPhone)
  if (phone === emergencyPhone) {
    if (password === config.auth.emergencyPassword) {
      const userPayload = {
        id: 'emergency-master',
        phone: emergencyPhone,
        name: 'حساب الطوارئ الاحتياطي',
        role: 'master',
        isEmergency: true,
      }
      const token = signToken(userPayload)
      return { token, user: userPayload }
    } else {
      const error = new Error('رقم الجوال أو كلمة المرور غير صحيحة')
      error.status = 401
      error.code = 'INVALID_CREDENTIALS'
      throw error
    }
  }

  // 2. البحث في قاعدة بيانات MongoDB
  const admin = await Admin.findOne({ phone })
  if (!admin) {
    const error = new Error('رقم الجوال أو كلمة المرور غير صحيحة')
    error.status = 401
    error.code = 'INVALID_CREDENTIALS'
    throw error
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash)
  if (!isMatch) {
    const error = new Error('رقم الجوال أو كلمة المرور غير صحيحة')
    error.status = 401
    error.code = 'INVALID_CREDENTIALS'
    throw error
  }

  // تحديث وقت آخر تسجيل دخول
  admin.lastLoginAt = new Date()
  await admin.save().catch(() => {})

  const userPayload = {
    id: admin._id.toString(),
    phone: admin.phone,
    name: admin.name || 'مدير المفاهيم القانونية',
    role: admin.role || 'admin',
    isEmergency: false,
  }

  const token = signToken(userPayload)
  return { token, user: userPayload }
}

/**
 * تغيير بيانات الدخول (رقم الجوال أو كلمة المرور)
 */
export async function changeCredentials({
  currentUserId,
  isEmergencyUser,
  currentPassword,
  newPhone,
  newPassword,
}) {
  const cleanNewPhone = newPhone ? normalizeDigits(newPhone) : null

  // إذا كان الدخول عبر حساب الطوارئ -> يُسمح بإعادة تعيين بيانات الحساب الأساسي مباشرة دون طلب كلمة المرور القديمة
  if (isEmergencyUser) {
    let targetAdmin = await Admin.findOne().sort({ createdAt: 1 })
    if (!targetAdmin) {
      // إنشاء حساب جديد إن لم يوجد
      const salt = await bcrypt.genSalt(10)
      const passwordHash = await bcrypt.hash(newPassword || config.auth.defaultPassword, salt)
      targetAdmin = await Admin.create({
        phone: cleanNewPhone || config.auth.defaultPhone,
        passwordHash,
        name: 'مدير المفاهيم القانونية',
        role: 'admin',
      })
    } else {
      if (cleanNewPhone) {
        targetAdmin.phone = cleanNewPhone
      }
      if (newPassword) {
        if (newPassword.length < 6) {
          const err = new Error('يجب ألا تقل كلمة المرور الجديدة عن 6 خانات')
          err.status = 400
          err.code = 'PASSWORD_TOO_SHORT'
          throw err
        }
        const salt = await bcrypt.genSalt(10)
        targetAdmin.passwordHash = await bcrypt.hash(newPassword, salt)
      }
      await targetAdmin.save()
    }

    return {
      success: true,
      phone: targetAdmin.phone,
      name: targetAdmin.name,
      message: 'تم تعيين بيانات الحساب الأساسي بنجاح بواسطة حساب الطوارئ',
    }
  }

  // المستخدم العادي: يجب التحقق من كلمة المرور الحالية
  if (!currentPassword) {
    const error = new Error('يرجى إدخال كلمة المرور الحالية للتأكيد')
    error.status = 400
    error.code = 'CURRENT_PASSWORD_REQUIRED'
    throw error
  }

  const admin = await Admin.findById(currentUserId)
  if (!admin) {
    const error = new Error('لم يتم العثور على الحساب المطلوب')
    error.status = 404
    error.code = 'USER_NOT_FOUND'
    throw error
  }

  const isMatch = await bcrypt.compare(currentPassword, admin.passwordHash)
  if (!isMatch) {
    const error = new Error('كلمة المرور الحالية غير صحيحة')
    error.status = 400
    error.code = 'INVALID_CURRENT_PASSWORD'
    throw error
  }

  if (cleanNewPhone && cleanNewPhone !== admin.phone) {
    const existing = await Admin.findOne({ phone: cleanNewPhone, _id: { $ne: admin._id } })
    if (existing) {
      const err = new Error('رقم الجوال المدخل مستخدم بالفعل لحساب آخر')
      err.status = 400
      err.code = 'PHONE_ALREADY_EXISTS'
      throw err
    }
    admin.phone = cleanNewPhone
  }

  if (newPassword) {
    if (newPassword.length < 6) {
      const err = new Error('يجب ألا تقل كلمة المرور الجديدة عن 6 خانات')
      err.status = 400
      err.code = 'PASSWORD_TOO_SHORT'
      throw err
    }
    const salt = await bcrypt.genSalt(10)
    admin.passwordHash = await bcrypt.hash(newPassword, salt)
  }

  await admin.save()

  return {
    success: true,
    phone: admin.phone,
    name: admin.name,
    message: 'تم تحديث بيانات الدخول بنجاح',
  }
}

