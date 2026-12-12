/**
 * @file DailyNotification.js
 * نموذج Mongoose لسجل الإشعارات اليومية (بصمات الحضور والانصراف واكتمال تحضير الدوائر).
 * يعتمد على مفتاح حدث فريد (eventKey) لمنع تكرار الإشعار لنفس الحدث،
 * ويُفهرس حسب تاريخ اليوم بتوقيت الرياض مع تنظيف تلقائي للأيام السابقة.
 */

import mongoose from 'mongoose'

const dailyNotificationSchema = new mongoose.Schema(
  {
    // مفتاح فريد يمنع تكرار تخزين نفس الحدث (مثال: 2026-12-07:check_in:101:08:15)
    eventKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    // تاريخ اليوم بتوقيت الرياض (YYYY-MM-DD) لضمان استرجاع إشعارات اليوم فقط
    date: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    // نوع الحدث: بصمة حضور | بصمة انصراف | اكتمال تحضير دائرة
    type: {
      type: String,
      required: true,
      enum: ['check_in', 'check_out', 'dept_completed'],
    },
    // بيانات الموظف (لحالتي الحضور والانصراف)
    employeeId: {
      type: String,
      default: null,
    },
    employeeName: {
      type: String,
      default: null,
      trim: true,
    },
    // بيانات الدائرة
    departmentId: {
      type: String,
      required: true,
    },
    departmentName: {
      type: String,
      required: true,
      trim: true,
    },
    // وقت الحدث بصيغة HH:mm بتوقيت الرياض (مثال: 08:42)
    punchTime: {
      type: String,
      required: true,
      trim: true,
    },
    // الطابع الزمني الدقيق للحدث للترتيب الزمني والمقارنة
    occurredAt: {
      type: Date,
      required: true,
    },
    // عدد الموظفين (يُستخدم في إشعار اكتمال الدائرة)
    employeeCount: {
      type: Number,
      default: null,
    },
    // قائمة معرفات المستخدمين الذين قرؤوا هذا الإشعار
    readBy: {
      type: [String],
      default: [],
    },
    // حذف تلقائي بعد 7 أيام لمنع تراكم البيانات القديمة في قاعدة البيانات
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: 'daily_notifications',
    bufferCommands: false,
  }
)

// فهرس مركب لاسترجاع إشعارات اليوم مرتبة من الأحدث للأقدم
dailyNotificationSchema.index({ date: 1, occurredAt: -1 })

// فهرس TTL للحذف التلقائي بعد انتهاء الصلاحية
dailyNotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const DailyNotification =
  mongoose.models.DailyNotification ||
  mongoose.model('DailyNotification', dailyNotificationSchema)
