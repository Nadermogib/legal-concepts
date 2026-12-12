/**
 * @file DepartmentCard.jsx
 * بطاقة إحصائيات الدائرة المعتمدة في شاشة النظرة العامة
 * تعرض ترويسة الدائرة + شارة عدد الموظفين + حالة ووقت اكتمال التحضير اليومي (أو المتبقي) + رسم الدونات
 */

import { CheckCircle2, Clock } from 'lucide-react'
import DonutChart from './DonutChart.jsx'
import { formatEmployeesCount, formatTime12 } from '../lib/format.js'

export default function DepartmentCard({
  department = {},
  keys = null,
  showCompletionStatus = false,
  className = '',
}) {
  const {
    name = 'دائرة بدون اسم',
    total = 0,
    employeeCount = total,
    counts = {},
    percentages = {},
    attendancePercent = 0,
    isCompleted = false,
    completedAt = null,
    remainingCount = Math.max(0, total - (counts?.present || 0)),
  } = department

  const badgeText = formatEmployeesCount(employeeCount || total || 0)
  const completedTimeStr = completedAt ? formatTime12(completedAt) : null

  return (
    <article
      aria-label={`إحصائيات ${name}`}
      className={`bg-white rounded-card p-5 sm:p-6 border shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between min-h-[330px] ${
        showCompletionStatus && isCompleted
          ? 'border-emerald-300/80 hover:border-emerald-400'
          : 'border-neutral-200/90 hover:border-brand-olive/60'
      } ${className}`}
    >
      {/* ترويسة البطاقة: اسم الدائرة وشارة عدد الموظفين وحالة الاكتمال */}
      <div className="pb-3.5 border-b border-brand-olive/40 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[19px] font-bold text-text-strong truncate" title={name}>
            {name}
          </h3>
          <span
            className="inline-flex items-center justify-center px-3.5 py-1 rounded-pill bg-gradient-to-r from-brand-olive to-[#b5b583] text-white text-[11px] font-bold shrink-0 select-none shadow-xs"
          >
            {badgeText}
          </span>
        </div>

        {/* شارة وقت اكتمال التحضير أو المتبقي في الوضع اليومي */}
        {showCompletionStatus && total > 0 && (
          <div className="flex items-center justify-between gap-2">
            {isCompleted && completedTimeStr ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#1E8C5A] text-xs font-bold shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>اكتمل التحضير: {completedTimeStr}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50/80 border border-amber-200/80 text-amber-800 text-xs font-bold">
                <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>متبقي {remainingCount} لإكمال التحضير</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* جسم البطاقة: رسم الدونات مع وسيلة الإيضاح */}
      <div className="pt-4 flex items-center justify-center grow">
        <DonutChart
          total={total}
          counts={counts}
          percentages={percentages}
          attendancePercent={attendancePercent}
          keys={keys}
          size={150}
          holeSize={78}
          className="justify-between w-full"
        />
      </div>
    </article>
  )
}
