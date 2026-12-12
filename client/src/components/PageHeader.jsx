/**
 * @file PageHeader.jsx
 * ترويسة الصفحة الموحدة لكافة الصفحات: العنوان والتاريخ ومؤشر التحديث التلقائي وزر التحديث
 * مصممة بتجاوب كامل للجوال (صفان أنيقان بدون تداخل أو قص) وسطح المكتب
 */

import RefreshButton from './RefreshButton.jsx'
import { formatDate, formatTime12 } from '../lib/format.js'

export default function PageHeader({
  title = '',
  date = new Date(),
  lastUpdatedAt = null,
  onRefresh,
  isRefreshing = false,
  actions = null,
  className = '',
}) {
  const formattedDate = typeof date === 'string' ? date : formatDate(date)
  const lastUpdatedStr = lastUpdatedAt ? formatTime12(lastUpdatedAt) : null

  return (
    <header
      className={`min-h-[82px] sm:min-h-[104px] py-3 px-3 sm:py-4 sm:px-8 border-b border-border-olive bg-white select-none flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 min-w-0 ${className}`}
    >
      {/* الصف الأول على الجوال: العنوان على اليمين + أزرار الجرس والتحديث على اليسار */}
      <div className="flex items-center justify-between gap-2 sm:block sm:min-w-0 sm:flex-1">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl sm:text-[28px] font-bold text-brand-gray leading-tight truncate">
            {title}
          </h1>

          {/* التاريخ وشارة التحديث في الشاشات المتوسطة والكبيرة */}
          <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1">
            {formattedDate && (
              <p className="text-base sm:text-lg font-normal text-brand-gray whitespace-nowrap">
                {formattedDate}
              </p>
            )}
            <span
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full whitespace-nowrap"
              title="يتم تحديث البيانات تلقائياً كل دقيقتين"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span>
                تحديث تلقائي كل دقيقتين
                {lastUpdatedStr && lastUpdatedStr !== '—' ? ` • آخر تحديث ${lastUpdatedStr}` : ''}
              </span>
            </span>
          </div>
        </div>

        {/* أزرار الإجراءات في شاشات الجوال (< sm) */}
        <div className="flex items-center gap-2 shrink-0 sm:hidden">
          {actions}
          {onRefresh && (
            <RefreshButton
              onClick={onRefresh}
              isLoading={isRefreshing}
            />
          )}
        </div>
      </div>

      {/* الصف الثاني على الجوال فقط (< sm): التاريخ + شارة التحديث التلقائي بشكل أفقي مريح */}
      <div className="flex sm:hidden flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {formattedDate && (
          <p className="text-xs font-medium text-brand-gray whitespace-nowrap">
            {formattedDate}
          </p>
        )}
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full whitespace-nowrap"
          title="يتم تحديث البيانات تلقائياً كل دقيقتين"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span>
            تحديث تلقائي
            {lastUpdatedStr && lastUpdatedStr !== '—' ? ` • ${lastUpdatedStr}` : ''}
          </span>
        </span>
      </div>

      {/* أزرار الإجراءات على الشاشات المتوسطة والكبيرة (>= sm) */}
      <div className="hidden sm:flex items-center gap-3 shrink-0">
        {actions}
        {onRefresh && (
          <RefreshButton
            onClick={onRefresh}
            isLoading={isRefreshing}
          />
        )}
      </div>
    </header>
  )
}
