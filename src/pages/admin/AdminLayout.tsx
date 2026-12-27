import { NavLink, Outlet } from 'react-router-dom';
import { Bell, CalendarClock, ClipboardList, MessageSquare, ShieldCheck, Store, Tractor, Users } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function AdminLayout() {
  const { lang } = useLanguage();

  const links = [
    { to: '/admin', end: true, en: 'Bookings', te: 'బుకింగ్స్', icon: ClipboardList },
    { to: '/admin/dealers', end: false, en: 'Dealers', te: 'డీలర్లు', icon: Store },
    { to: '/admin/services', end: false, en: 'Services', te: 'సేవలు', icon: Tractor },
    { to: '/admin/slots', end: false, en: 'Slots', te: 'స్లాట్‌లు', icon: CalendarClock },
    { to: '/admin/farmers', end: false, en: 'Farmers', te: 'రైతులు', icon: Users },
    { to: '/admin/enquiries', end: false, en: 'Enquiries', te: 'విచారణలు', icon: MessageSquare },
    { to: '/admin/notices', end: false, en: 'Notices', te: 'ప్రకటనలు', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center gap-2 rounded-2xl bg-fpo-harvest-light px-4 py-3 text-stone-900">
        <ShieldCheck className="h-5 w-5 text-fpo-harvest-dark" aria-hidden="true" />
        <span className="text-sm font-extrabold">
          {lang === 'te' ? 'FPO స్టాఫ్ అడ్మిన్ ప్యానెల్' : 'FPO Staff Admin Panel'}
        </span>
      </div>

      <nav aria-label="Admin navigation" className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-fpo-soil text-white'
                    : 'border border-stone-200 bg-white text-stone-800 hover:bg-stone-100'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'te' ? item.te : item.en}</span>
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
