/**
 * @file RefreshButton.jsx
 * زر التحديث الموحد في الترويسة العليا لكافة الصفحات
 * مستجيب بالكامل لشاشات الجوال وسطح المكتب
 */

import { RefreshCw } from 'lucide-react'

export default function RefreshButton({
  onClick,
  isLoading = false,
  disabled = false,
  className = '',
}) {
  const isBusy = Boolean(isLoading)

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isBusy}
      className={`group inline-flex items-center justify-center gap-1.5 sm:gap-2.5 h-10 sm:h-[50px] px-3 sm:px-6 bg-gradient-to-r from-[#7b8390] to-[#68707c] hover:from-[#6d7582] hover:to-[#5a626d] text-white rounded-card font-bold text-sm sm:text-lg whitespace-nowrap shrink-0 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 select-none shadow-sm cursor-pointer ${className}`}
      title="تحديث البيانات من جسر"
    >
      <RefreshCw
        className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 transition-transform duration-500 ${
          isBusy ? 'animate-spin' : 'group-hover:rotate-180'
        }`}
        strokeWidth={2}
      />
      <span className="sm:hidden">{isBusy ? 'تحديث...' : 'تحديث'}</span>
      <span className="hidden sm:inline">{isBusy ? 'جارٍ التحديث...' : 'تحديث'}</span>
    </button>
  )
}
