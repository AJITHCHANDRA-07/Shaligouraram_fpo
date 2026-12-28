import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, ImagePlus, Languages, LogOut, UserCheck } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import {
  fetchHomeSlides,
  fetchServices,
  setInstantAdminBookings,
  setInstantAdminDealers,
} from '../../lib/dataApi';

export function AdminLayout() {
  const { lang, toggleLang } = useLanguage();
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
    <div className="min-h-screen bg-[#FAF9F5] text-[#1B1C1A]">
      <div className="mx-auto max-w-[1280px] px-6 py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Admin sections" className="flex gap-2">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#167A3E] text-white shadow-sm'
                        : 'border border-[#BECABC] bg-white text-[#1B1C1A] hover:bg-[#F4F4F0]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{lang === 'te' ? item.te : item.en}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={lang === 'te' ? 'Switch to English' : 'తెలుగులోకి మార్చండి'}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#BECABC] bg-white px-4 text-sm font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0]"
            >
              <Languages className="h-4 w-4 text-[#167A3E]" aria-hidden="true" />
              <span>{lang === 'te' ? 'EN' : 'తెలుగు'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#BECABC] bg-white px-4 text-sm font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {lang === 'te' ? 'లాగ్ అవుట్' : 'Logout'}
            </button>
          </div>
        </div>

        <Outlet />
      </div>
    </div>
  );
}
