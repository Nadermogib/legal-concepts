/**
 * @file Admin.js
 * نموذج Mongoose لحسابات المدراء والمصادقة برقم الجوال وكلمة المرور
 */

import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      default: 'مدير النظام',
      trim: true,
    },
    role: {
      type: String,
      default: 'admin',
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'admins',
    bufferCommands: false,
  }
)

export const Admin = mongoose.models.Admin || mongoose.model('Admin', adminSchema)

