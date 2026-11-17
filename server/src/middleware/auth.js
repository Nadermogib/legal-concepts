/**
 * @file auth.js
 * طبقة المصادقة والتحقق من رمز JWT (Bearer Token)
 * تحمي جميع مسارات الـ API وتستثني:
 * - /api/health
 * - /api/auth/login
 */

import { verifyToken } from '../services/authService.js'

export function jwtAuth(req, res, next) {
  // استثناء المسارات العامة
  if (
    req.path === '/api/health' ||
    req.path === '/health' ||
    req.path === '/api/auth/login'
  ) {
    return next()
  }

  // إذا لم يكن الطلب يستهدف الـ /api (مثلاً ملفات الواجهة الثابتة أو SPA Fallback)، نتركه يمر
  if (!req.path.startsWith('/api')) {
    return next()
  }

  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'مطلوب تسجيل الدخول للوصول إلى هذا المورد',
      },
    })
  }

  const token = authHeader.slice(7).trim()
  try {
    const decoded = verifyToken(token)
    req.user = decoded
    return next()
  } catch (err) {
    return res.status(401).json({
      error: {
        code: 'TOKEN_EXPIRED',
        message: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً',
      },
    })
  }
}

// للتوافق مع التسميات القديمة
export const basicAuth = jwtAuth
export default jwtAuth
