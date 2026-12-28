import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Home,
  Languages,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sprout,
  Sun,
  Tractor,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

export function Navbar() {
  const { lang, toggleLang, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { user, isAdmin, isDealer, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const publicLinks = [
    { to: '/', label: t.nav.home },
    { to: '/about', label: t.nav.about },
    { to: '/services', label: t.nav.services },
    { to: '/products', label: t.nav.products },
    { to: '/stories', label: t.nav.stories },
    { to: '/enquiry', label: t.nav.enquiry },
    { to: '/contact', label: t.nav.contact },
  ];

  const handleLogout = async () => {
    await signOut();
    setOpen(false);
    navigate('/');
  };

  const mobileTabs = [
    { to: '/', label: lang === 'te' ? 'హోమ్' : 'Home', icon: Home, end: true },
    { to: '/services', label: lang === 'te' ? 'సేవలు' : 'Services', icon: Tractor, end: false },
    { to: '/book', label: lang === 'te' ? 'బుక్' : 'Book', icon: CalendarCheck, end: false },
    { to: '/enquiry', label: lang === 'te' ? 'విచారణ' : 'Enquiry', icon: MessageSquare, end: false },
    {
      to: user ? (isAdmin ? '/admin' : isDealer ? '/dealer' : '/farmer/dashboard') : '/login',
      label: user ? (lang === 'te' ? 'ఖాతా' : 'Account') : lang === 'te' ? 'లాగిన్' : 'Login',
      icon: user ? User : LogIn,
      end: false,
    },
  ];

  return (
    <>
    <header className="sticky top-0 z-40 w-full border-b border-[#B7D7BF] bg-[#E3F2E6]/95 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
        <Link to="/" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-2.5" onClick={() => setOpen(false)}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fpo-green to-fpo-green-dark text-white shadow-sm sm:h-11 sm:w-11 sm:rounded-2xl">
            <Sprout className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-sm font-extrabold leading-tight text-fpo-green-dark sm:text-lg">
              {t.fpoName}
            </span>
            <span className="block truncate text-[10px] font-semibold text-fpo-soil sm:text-[11px]">
              {lang === 'te' ? 'శాలిగౌరారం, తెలంగాణ' : 'Shaligouraram, Telangana'}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {publicLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-xl px-3 py-2 text-sm font-bold transition-colors ${
                  isActive
                    ? 'bg-[#167A3E] text-white shadow-sm'
                    : 'text-[#144527] hover:bg-[#D2EAD7]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
            title={isDark ? 'Day Mode' : 'Night Mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300 bg-fpo-cream text-stone-900 hover:bg-stone-200 sm:min-h-11 sm:w-auto sm:px-3 sm:py-2"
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
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-stone-300 bg-fpo-cream px-2.5 text-xs font-bold text-stone-900 hover:bg-stone-200 sm:min-h-11 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm"
          >
            <Languages className="h-4 w-4 text-fpo-green" aria-hidden="true" />
            <span>{lang === 'te' ? 'EN' : 'తెలుగు'}</span>
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            {user ? (
              <>
                <Link
                  to="/farmer/dashboard"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-fpo-green px-4 py-2 text-sm font-bold text-white hover:bg-fpo-green-dark"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  {t.nav.dashboard}
                </Link>
                {isDealer && (
                  <Link
                    to="/dealer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-fpo-soil px-3.5 py-2 text-sm font-bold text-white hover:bg-stone-800"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    {lang === 'te' ? 'డీలర్' : 'Dealer'}
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-fpo-harvest px-3.5 py-2 text-sm font-bold text-stone-950 hover:bg-amber-400"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    {t.nav.admin}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t.nav.logout}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 px-3 py-2 text-stone-700 hover:bg-stone-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-fpo-green px-4 py-2 text-sm font-bold text-white hover:bg-fpo-green-dark"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {t.nav.login}
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800 lg:hidden"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 lg:hidden">
          <nav className="grid gap-1.5" aria-label="Mobile navigation">
            {publicLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-12 items-center rounded-xl px-4 text-base font-bold ${
                    isActive ? 'bg-fpo-green-light text-fpo-green-dark' : 'text-stone-800 hover:bg-stone-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 grid gap-2 border-t border-stone-200 pt-4">
            {user ? (
              <>
                <Link to="/farmer/dashboard" onClick={() => setOpen(false)} className="btn-primary w-full">
                  <User className="h-5 w-5" aria-hidden="true" />
                  {t.nav.dashboard}
                </Link>
                {isDealer && (
                  <Link to="/dealer" onClick={() => setOpen(false)} className="btn-secondary w-full">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                    {lang === 'te' ? 'డీలర్ పోర్టల్' : 'Dealer Portal'}
                  </Link>
                )}
                {isAdmin && (
                  <Link to="/admin" onClick={() => setOpen(false)} className="btn-harvest w-full">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    {t.nav.admin}
                  </Link>
                )}
                <button type="button" onClick={handleLogout} className="btn-secondary w-full">
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                  {t.nav.logout}
                </button>
              </>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="btn-primary w-full">
                <LogIn className="h-5 w-5" aria-hidden="true" />
                {t.nav.login}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>

    {/* Mobile-Only Apple HIG Bottom Tab Bar (Laptop/PC untouched) */}
    <nav
      aria-label="Mobile quick tabs"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#B7D7BF] bg-[#E9F5EB]/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {mobileTabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[#167A3E]' : 'text-stone-600'
              }`
            }
          >
            <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            <span className="truncate">{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
    </>
  );
}
