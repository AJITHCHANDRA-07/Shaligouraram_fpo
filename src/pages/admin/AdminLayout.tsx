import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, ImagePlus, Languages, LogOut, Moon, Sun, UserCheck } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { supabase } from '../../lib/supabase';
import {
  fetchHomeSlides,
  fetchServices,
  setInstantAdminBookings,
  setInstantAdminDealers,
} from '../../lib/dataApi';

export function AdminLayout() {
  const { lang, toggleLang } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { signOut, adminPhone, profile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const phone = adminPhone || profile?.phone || '';
    void Promise.all([
      fetchServices(),
      fetchHomeSlides(),
      supabase.rpc('admin_get_bookings', { p_admin_phone: phone }).then((r) => {
        if (Array.isArray(r.data)) setInstantAdminBookings(r.data);
      }),
      supabase.rpc('admin_get_dealers', { p_admin_phone: phone }).then((r) => {
        if (Array.isArray(r.data)) setInstantAdminDealers(r.data);
      }),
    ]);
  }, [adminPhone, profile?.phone]);

  const links = [
    { to: '/admin', end: true, en: 'Services & Stats', te: 'సేవలు & గణాంకాలు', icon: BarChart3 },
    { to: '/admin/slides', end: false, en: 'Image Upload', te: 'ఫోటో అప్‌లోడ్', icon: ImagePlus },
    { to: '/admin/dealers', end: false, en: 'Dealer Approvals', te: 'డీలర్ ఆమోదాలు', icon: UserCheck },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen text-[#1B1C1A]">
      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#B7D7BF] bg-[#E3F2E6]/90 p-3 shadow-sm sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <nav
            aria-label="Admin sections"
            className="flex flex-wrap gap-2"
          >
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold transition-colors sm:flex-initial sm:px-4 sm:text-sm ${
                      isActive
                        ? 'bg-[#167A3E] text-white shadow-sm'
                        : 'border border-[#BECABC]/70 bg-white text-[#1B1C1A] hover:bg-[#F4F4F0]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'te' ? item.te : item.en}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              title={isDark ? 'Day Mode' : 'Night Mode'}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-[#1B1C1A] transition-colors hover:bg-[#F4F4F0]"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={lang === 'te' ? 'Switch to English' : 'తెలుగులోకి మార్చండి'}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-xs font-semibold text-[#1B1C1A] transition-colors hover:bg-[#F4F4F0] sm:px-4 sm:text-sm"
            >
              <Languages className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />
              <span>{lang === 'te' ? 'EN' : 'తెలుగు'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#BECABC]/70 bg-white px-3.5 text-xs font-semibold text-[#1B1C1A] transition-colors hover:bg-[#F4F4F0] sm:px-4 sm:text-sm"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'te' ? 'లాగ్ అవుట్' : 'Logout'}</span>
            </button>
          </div>
        </div>

        <Outlet />
      </div>
    </div>
  );
}
