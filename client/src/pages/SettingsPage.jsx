/**
 * @file SettingsPage.jsx
 * صفحة الإعدادات:
 * - تبويب اختيار الدوائر المشمولة بمفاتيح التبديل وحفظها
 * - تبويب أمان الحساب وتغيير رقم الجوال وكلمة المرور وحساب الطوارئ
 */

import { useState, useEffect, useMemo } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Check, AlertCircle, Save, Loader2, KeyRound, ShieldAlert, Eye, EyeOff, Lock, Phone } from 'lucide-react'
import { useDepartments, useSettings, useUpdateSettings } from '../hooks/useSettings.js'
import { useAuth } from '../context/AuthContext.jsx'
import { changePassword } from '../api/client.js'
import Tabs from '../components/Tabs.jsx'
import Toggle from '../components/Toggle.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'

const SETTINGS_TABS = [
  { id: 'departments', label: 'دوائر الحضور' },
  { id: 'security', label: 'أمان الحساب وكلمة المرور' },
]

function SettingsSkeleton() {
  return (
    <div className="space-y-6 max-w-2xl" aria-busy="true" aria-label="جارٍ التحميل">
      <div className="space-y-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between py-3 border-b border-border-grid/30"
          >
            <div className="space-y-2">
              <div className="w-48 h-4 bg-tab-track/70 rounded animate-pulse" />
              <div className="w-16 h-3 bg-tab-track/50 rounded animate-pulse" />
            </div>
            <div className="w-12 h-7 bg-tab-track/60 rounded-full animate-pulse" />
          </div>
        ))}
      </div>
      <div className="w-32 h-10 bg-tab-track/70 rounded-card animate-pulse" />
    </div>
  )
}

export default function SettingsPage() {
  const { registerRefresh } = useOutletContext() ?? {}
  const { user, isEmergency, updateUser } = useAuth()

  const [activeTab, setActiveTab] = useState('departments')

  // ---------- تبويب 1: الدوائر المشمولة ----------
  const {
    data: deptsData,
    isPending: isDeptsPending,
    isError: isDeptsError,
    error: deptsError,
    refetch: refetchDepts,
  } = useDepartments()

  const {
    data: settingsData,
    isPending: isSettingsPending,
    isError: isSettingsError,
    error: settingsError,
    refetch: refetchSettings,
  } = useSettings()

  const updateMutation = useUpdateSettings()
  const [selectedIds, setSelectedIds] = useState(null)
  const [deptFeedback, setDeptFeedback] = useState(null)

  useEffect(() => {
    registerRefresh?.(async () => {
      await Promise.all([refetchDepts(), refetchSettings()])
    })
    return () => registerRefresh?.(null)
  }, [refetchDepts, refetchSettings, registerRefresh])

  useEffect(() => {
    if (settingsData?.enabledDepartmentIds && selectedIds === null) {
      setSelectedIds(settingsData.enabledDepartmentIds)
    } else if (!settingsData && deptsData?.departments && selectedIds === null) {
      const initial = deptsData.departments.filter((d) => d.enabled).map((d) => d.id)
      setSelectedIds(initial)
    }
  }, [settingsData, deptsData, selectedIds])

  const departments = useMemo(() => deptsData?.departments || [], [deptsData])

  const handleToggle = (deptId, nextChecked) => {
    setDeptFeedback(null)
    setSelectedIds((prev) => {
      const current = prev || []
      if (nextChecked) {
        return current.includes(deptId) ? current : [...current, deptId]
      }
      return current.filter((id) => id !== deptId)
    })
  }

  const hasChanges = useMemo(() => {
    if (!selectedIds || !settingsData?.enabledDepartmentIds) return false
    const a = [...selectedIds].sort()
    const b = [...settingsData.enabledDepartmentIds].sort()
    if (a.length !== b.length) return true
    return a.some((id, idx) => id !== b[idx])
  }, [selectedIds, settingsData])

  const isValid = Boolean(selectedIds && selectedIds.length > 0)

  const handleSaveDepartments = async (e) => {
    e.preventDefault()
    if (!isValid || updateMutation.isPending) return
    setDeptFeedback(null)

    try {
      await updateMutation.mutateAsync({ enabledDepartmentIds: selectedIds })
      setDeptFeedback({
        type: 'success',
        message: 'تم حفظ إعدادات الدوائر بنجاح وتحديث لوحة المتابعة.',
      })
    } catch (err) {
      setDeptFeedback({
        type: 'error',
        message: err.message || 'حدث خطأ أثناء حفظ الإعدادات، يرجى المحاولة لاحقاً.',
      })
    }
  }

  // ---------- تبويب 2: أمان الحساب وتغيير كلمة المرور ----------
  const [phoneInput, setPhoneInput] = useState(user?.phone || '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPass, setShowCurrentPass] = useState(false)
  const [showNewPass, setShowNewPass] = useState(false)
  const [securityLoading, setSecurityLoading] = useState(false)
  const [securityFeedback, setSecurityFeedback] = useState(null)

  useEffect(() => {
    if (user?.phone && !phoneInput) {
      setPhoneInput(user.phone)
    }
  }, [user, phoneInput])

  const handleSaveSecurity = async (e) => {
    e.preventDefault()
    setSecurityFeedback(null)

    if (!isEmergency && !currentPassword) {
      setSecurityFeedback({
        type: 'error',
        message: 'يرجى إدخال كلمة المرور الحالية لتأكيد التغيير',
      })
      return
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        setSecurityFeedback({
          type: 'error',
          message: 'يجب ألا تقل كلمة المرور الجديدة عن 6 خانات',
        })
        return
      }
      if (newPassword !== confirmPassword) {
        setSecurityFeedback({
          type: 'error',
          message: 'كلمة المرور الجديدة وتأكيدها غير متطابقين',
        })
        return
      }
    }

    try {
      setSecurityLoading(true)
      const res = await changePassword({
        currentPassword: isEmergency ? undefined : currentPassword,
        newPhone: phoneInput.trim(),
        newPassword: newPassword || undefined,
      })

      if (phoneInput.trim()) {
        updateUser({ phone: phoneInput.trim() })
      }

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      setSecurityFeedback({
        type: 'success',
        message: res.message || 'تم تحديث بيانات الدخول بنجاح',
      })
    } catch (err) {
      setSecurityFeedback({
        type: 'error',
        message: err.message || 'فشل تحديث بيانات الدخول',
      })
    } finally {
      setSecurityLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* مبدل التبويبات */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border-grid/40 pb-4">
        <Tabs tabs={SETTINGS_TABS} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* المحتوى حسب التبويب النشط */}
      {activeTab === 'departments' ? (
        <div>
          {isDeptsPending || isSettingsPending ? (
            <SettingsSkeleton />
          ) : isDeptsError || isSettingsError ? (
            <ErrorState
              title="تعذّر تحميل إعدادات الدوائر"
              message={deptsError?.message || settingsError?.message || 'يرجى التحقق من الاتصال بالخادم.'}
              onRetry={() => {
                refetchDepts()
                refetchSettings()
              }}
            />
          ) : departments.length === 0 ? (
            <EmptyState
              title="لا توجد دوائر متاحة"
              description="لم يتم العثور على دوائر مسجلة في نظام جسر لتفعيلها."
            />
          ) : (
            <form onSubmit={handleSaveDepartments} className="space-y-6 max-w-2xl">
              {/* رسائل التغذية الراجعة */}
              {deptFeedback && (
                <div
                  role="alert"
                  className={`flex items-center gap-3 p-4 rounded-card text-sm font-medium transition-all ${
                    deptFeedback.type === 'success'
                      ? 'bg-status-present-bg text-status-present border border-status-present/20'
                      : 'bg-status-absent-bg text-status-absent border border-status-absent/20'
                  }`}
                >
                  {deptFeedback.type === 'success' ? (
                    <Check className="w-5 h-5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 shrink-0" />
                  )}
                  <span>{deptFeedback.message}</span>
                </div>
              )}

              {/* تنبيه عند إلغاء تحديد كافة الدوائر */}
              {!isValid && (
                <div
                  role="alert"
                  className="flex items-center gap-3 p-4 rounded-card text-sm font-medium bg-amber-50 text-amber-900 border border-amber-200"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-600" />
                  <span>فعّل دائرة واحدة على الأقل لتتمكن من حفظ الإعدادات.</span>
                </div>
              )}

              {/* قائمة الدوائر بمفاتيح التبديل */}
              <div className="bg-white rounded-card divide-y divide-border-grid/50 border border-border-grid/40 shadow-sm overflow-hidden">
                {departments.map((dept) => {
                  const isChecked = Boolean(selectedIds?.includes(dept.id))
                  return (
                    <div
                      key={dept.id}
                      className="px-5 sm:px-8 py-4 flex items-center justify-between gap-6 hover:bg-tab-track/10 transition-colors"
                    >
                      <div className="flex flex-col text-right min-w-0 pr-1">
                        <span className="text-[16px] sm:text-[17px] font-bold text-text-strong leading-snug">
                          {dept.name}
                        </span>
                        <span className="text-[13px] sm:text-[14px] text-text-muted mt-0.5 font-medium">
                          {dept.displayCode || '—'}
                        </span>
                      </div>

                      <Toggle
                        checked={isChecked}
                        onChange={(nextChecked) => handleToggle(dept.id, nextChecked)}
                        ariaLabel={`تبديل تفعيل دائرة ${dept.name}`}
                      />
                    </div>
                  )
                })}
              </div>

              {/* أزرار الحفظ */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="submit"
                  id="save-settings-button"
                  disabled={!isValid || updateMutation.isPending}
                  className={`px-8 py-2.5 rounded-card text-base font-bold text-white transition-all duration-200 inline-flex items-center gap-2 shadow-sm cursor-pointer select-none ${
                    !isValid
                      ? 'bg-brand-gray/60 opacity-60 cursor-not-allowed'
                      : updateMutation.isPending
                      ? 'bg-brand-olive opacity-80 cursor-wait'
                      : 'bg-brand-olive hover:bg-olive-soft hover:text-text-strong active:scale-[0.98]'
                  }`}
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>جارٍ الحفظ...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span>حفظ الإعدادات</span>
                    </>
                  )}
                </button>

                {hasChanges && isValid && (
                  <span className="text-xs sm:text-sm font-medium text-text-muted animate-pulse">
                    توجد تعديلات غير محفوظة
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      ) : (
        /* تبويب أمان الحساب وكلمة المرور */
        <div className="max-w-2xl">
          <div className="bg-white rounded-card border border-border-grid/50 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-border-grid/30">
              <div className="w-10 h-10 rounded-xl bg-brand-olive/10 text-brand-olive flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-text-strong">بيانات الدخول وأمان الحساب</h2>
                <p className="text-xs text-text-muted mt-0.5">
                  قم بتحديث رقم الجوال أو تعيين كلمة مرور جديدة لحسابك.
                </p>
              </div>
            </div>

            {/* تنبيه حساب الطوارئ إن وجد */}
            {isEmergency && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3 text-amber-900 text-xs">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-950">أنت مسجل حالياً بواسطة حساب الطوارئ (0000000000)</p>
                  <p className="text-neutral-700 leading-relaxed">
                    يمكنك إعادة تعيين رقم الجوال وكلمة المرور للحساب الأساسي مباشرة أدناه بدون الحاجة لإدخال كلمة المرور القديمة المنسية.
                  </p>
                </div>
              </div>
            )}

            {/* رسائل التغذية الراجعة */}
            {securityFeedback && (
              <div
                role="alert"
                className={`flex items-center gap-3 p-4 rounded-card text-sm font-medium transition-all ${
                  securityFeedback.type === 'success'
                    ? 'bg-status-present-bg text-status-present border border-status-present/20'
                    : 'bg-status-absent-bg text-status-absent border border-status-absent/20'
                }`}
              >
                {securityFeedback.type === 'success' ? (
                  <Check className="w-5 h-5 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0" />
                )}
                <span>{securityFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleSaveSecurity} className="space-y-5" noValidate>
              {/* رقم الجوال */}
              <div className="space-y-1.5">
                <label htmlFor="sec-phone" className="block text-xs font-bold text-text-strong">
                  رقم الجوال لتسجيل الدخول
                </label>
                <div className="relative max-w-md">
                  <input
                    id="sec-phone"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="0500000000"
                    dir="ltr"
                    disabled={securityLoading}
                    className="w-full bg-tab-track/20 border border-border-grid focus:border-brand-olive focus:ring-1 focus:ring-brand-olive rounded-xl px-4 py-2.5 pl-10 text-sm text-text-strong outline-none text-left disabled:opacity-50"
                  />
                  <Phone className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <p className="text-[11px] text-text-muted">هذا الرقم هو المستخدم في صفحة تسجيل الدخول.</p>
              </div>

              {/* كلمة المرور الحالية (غير مطلوبة إذا تم الدخول بحساب الطوارئ) */}
              {!isEmergency && (
                <div className="space-y-1.5 pt-2 border-t border-border-grid/30">
                  <label htmlFor="sec-cur-pass" className="block text-xs font-bold text-text-strong">
                    كلمة المرور الحالية <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative max-w-md">
                    <input
                      id="sec-cur-pass"
                      type={showCurrentPass ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                      disabled={securityLoading}
                      className="w-full bg-tab-track/20 border border-border-grid focus:border-brand-olive focus:ring-1 focus:ring-brand-olive rounded-xl px-4 py-2.5 pl-10 pr-10 text-sm text-text-strong outline-none text-left disabled:opacity-50"
                    />
                    <Lock className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-strong p-1"
                      tabIndex={-1}
                    >
                      {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* كلمة المرور الجديدة */}
              <div className="space-y-1.5 pt-2 border-t border-border-grid/30">
                <label htmlFor="sec-new-pass" className="block text-xs font-bold text-text-strong">
                  كلمة المرور الجديدة {isEmergency && <span className="text-rose-500">*</span>}
                </label>
                <div className="relative max-w-md">
                  <input
                    id="sec-new-pass"
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="•••••••• (اتركها فارغة إذا لم ترغب بتغييرها)"
                    dir="ltr"
                    disabled={securityLoading}
                    className="w-full bg-tab-track/20 border border-border-grid focus:border-brand-olive focus:ring-1 focus:ring-brand-olive rounded-xl px-4 py-2.5 pl-10 pr-10 text-sm text-text-strong outline-none text-left disabled:opacity-50"
                  />
                  <Lock className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-strong p-1"
                    tabIndex={-1}
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* تأكيد كلمة المرور الجديدة */}
              {newPassword && (
                <div className="space-y-1.5">
                  <label htmlFor="sec-conf-pass" className="block text-xs font-bold text-text-strong">
                    تأكيد كلمة المرور الجديدة <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative max-w-md">
                    <input
                      id="sec-conf-pass"
                      type={showNewPass ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                      disabled={securityLoading}
                      className="w-full bg-tab-track/20 border border-border-grid focus:border-brand-olive focus:ring-1 focus:ring-brand-olive rounded-xl px-4 py-2.5 pl-10 text-sm text-text-strong outline-none text-left disabled:opacity-50"
                    />
                    <Lock className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* زر الحفظ */}
              <div className="pt-3">
                <button
                  type="submit"
                  disabled={securityLoading}
                  className="px-8 py-2.5 rounded-card text-base font-bold text-white bg-brand-olive hover:bg-olive-soft hover:text-text-strong transition-all inline-flex items-center gap-2 shadow-sm cursor-pointer select-none disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {securityLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>جارٍ التحديث...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span>تحديث بيانات الدخول</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
