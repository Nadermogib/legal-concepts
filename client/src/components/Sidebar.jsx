/**
 * @file Sidebar.jsx
 * القائمة الجانبية (282px) على اليمين: الشعار وثلاثة عناصر تنقل بحالة نشطة
 * تدعم الفتح والإغلاق بسلاسة على كافة الشاشات (السطح المكتبي والجوال)
 */

import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Fingerprint, Settings, ChevronRight, LogOut, User, ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import logo from '../assets/images/logo.png'

export const NAV_ITEMS = [
  { to: '/', label: 'نظرة عامة', icon: LayoutDashboard, end: true },
  { to: '/reports', label: 'تقارير البصمة', icon: Fingerprint },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
]

export default function Sidebar({ open = true, onClose }) {
  const { user, logout } = useAuth()

  const handleNavClick = () => {
    // إغلاق القائمة تلقائياً بعد النقر فقط على الشاشات الصغيرة (الجوال)
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && onClose) {
      onClose()
    }
  }

  return (
    <>
      {/* خلفية معتمة للشاشات الصغيرة */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 lg:hidden print:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        aria-label="القائمة الجانبية"
        className={`fixed inset-y-0 right-0 z-50 bg-gradient-to-b from-[#8c8c8c] via-[#949494] to-[#888888] shadow-2xl transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:z-auto lg:shadow-none overflow-hidden print:hidden ${
          open
            ? 'w-[282px] max-w-[85vw] translate-x-0 opacity-100 visible'
            : 'w-0 max-w-0 translate-x-full lg:translate-x-0 opacity-0 invisible pointer-events-none'
        }`}
      >
        {/* حاوية داخلية ذات عرض ثابت 282px لمنع تشوه المحتوى أثناء حركة الفتح والإغلاق */}
        <div className="w-[282px] h-full flex flex-col relative overflow-y-auto">
          {/* زر إغلاق القائمة */}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة الجانبية"
            title="إغلاق القائمة الجانبية"
            className="absolute top-3.5 left-3.5 text-white/80 hover:text-white p-1.5 cursor-pointer hover:bg-white/15 rounded-lg transition-all duration-200 group"
          >
            <ChevronRight className="w-5 h-5 transition-transform duration-200 group-hover:-translate-x-0.5" strokeWidth={2} />
          </button>

          {/* الشعار */}
          <div className="pt-9 px-0 flex justify-center">
            <img
              src={logo}
              alt="شعار المفاهيم القانونية"
              className="w-[226px] max-w-[80%] h-auto object-contain select-none drop-shadow-sm"
              draggable="false"
            />
          </div>

          {/* روابط التنقل الرئيسية */}
          <nav className="mt-10 flex flex-col gap-[18px]" aria-label="التنقل الرئيسي">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={handleNavClick}
                className={({ isActive }) =>
                  `group relative h-[51px] flex items-center gap-[14px] pr-[16px] pl-4 text-[17px] transition-all duration-200 select-none ${
                    isActive
                      ? 'bg-sidebar-active-bg/95 text-brand-olive font-bold shadow-inner'
                      : 'text-white/90 hover:text-white hover:bg-white/10 hover:pr-[20px]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute right-0 inset-y-1 w-[5px] rounded-l-full bg-brand-olive shadow-sm" />
                    )}
                    <Icon
                      className={`w-[22px] h-[22px] shrink-0 transition-transform duration-200 ${
                        isActive ? 'scale-110' : 'group-hover:scale-105'
                      }`}
                      strokeWidth={isActive ? 2 : 1.5}
                    />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* معلومات الحساب المسجل وزر تسجيل الخروج */}
          <div className="mt-auto p-4 border-t border-white/15 flex flex-col gap-2">
            <div className="px-1 py-1 flex items-center gap-2.5 text-white/95">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  user?.isEmergency ? 'bg-amber-500/30 text-amber-300' : 'bg-white/20 text-white'
                }`}
              >
                {user?.isEmergency ? <ShieldAlert className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate text-white">
                  {user?.isEmergency ? 'حساب الطوارئ' : user?.name || 'مدير النظام'}
                </p>
                <p className="text-[11px] text-white/75 font-mono truncate" dir="ltr">
                  {user?.phone || '0500000000'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-100 hover:text-white bg-rose-950/20 hover:bg-rose-600/30 border border-rose-500/20 rounded-xl transition-all cursor-pointer select-none active:scale-95"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

