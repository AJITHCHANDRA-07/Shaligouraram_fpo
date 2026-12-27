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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Zero 3D on Farmer Dashboard for fast mobile performance */}
      <nav
        aria-label="Farmer portal navigation"
        className="mb-6 flex gap-2 overflow-x-auto pb-2"
      >
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-fpo-green text-white shadow-sm'
                    : 'border border-stone-200 bg-white text-stone-800 hover:bg-stone-100'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <Outlet />
    </div>
  );
}
