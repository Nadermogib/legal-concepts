/**
 * @file Tabs.jsx
 * مبدّل التبويبات المعتمد في التقارير (التقرير اليومي / التقرير الشهري)
 * حاوية بخلفية tab-track (#D9D9D9) وتبويب نشط أبيض بظل خفيف
 */

export default function Tabs({
  tabs = [], // [{ id, label }]
  activeTab,
  onChange,
  className = '',
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full flex-wrap sm:flex-nowrap items-center bg-tab-track p-1.5 rounded-card select-none gap-1 sm:gap-0 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange && onChange(tab.id)}
            className={`min-w-0 sm:min-w-[105px] h-[38px] sm:h-[40px] px-3 sm:px-4 rounded-md text-xs sm:text-sm whitespace-nowrap transition-all duration-150 flex items-center justify-center font-bold cursor-pointer ${
              isActive
                ? 'bg-white text-text-strong shadow-sm'
                : 'text-text-inactive-tab hover:text-text-strong font-normal'
            }`}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
