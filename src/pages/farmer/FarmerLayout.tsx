import { NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  MessageSquare,
  UserCog,
} from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function FarmerLayout() {
  const { t } = useLanguage();

  const links = [
    { to: '/farmer/dashboard', label: t.farmerNav.dashboard, icon: LayoutDashboard },
    { to: '/farmer/book', label: t.farmerNav.book, icon: CalendarCheck },
    { to: '/farmer/bookings', label: t.farmerNav.bookings, icon: ClipboardList },
    { to: '/farmer/enquiries', label: t.farmerNav.enquiries, icon: MessageSquare },
    { to: '/farmer/notices', label: t.farmerNav.notices, icon: Bell },
    { to: '/farmer/profile', label: t.farmerNav.profile, icon: UserCog },
  ];

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-4 md:px-6 md:py-6">
      {/* Zero 3D on Farmer Dashboard for fast mobile performance */}
      <nav
        aria-label="Farmer portal navigation"
        className="mb-5 grid grid-cols-3 gap-2 md:mb-6 md:flex md:gap-2 md:overflow-x-auto md:pb-2"
      >
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-center text-xs font-bold transition-colors md:min-h-12 md:shrink-0 md:justify-start md:gap-2 md:px-4 md:text-sm ${
                  isActive
                    ? 'bg-fpo-green text-white shadow-sm'
                    : 'border border-stone-200 bg-white text-stone-800 hover:bg-stone-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}
