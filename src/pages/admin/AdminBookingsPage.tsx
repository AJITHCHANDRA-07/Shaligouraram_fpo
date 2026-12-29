import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Calendar, CheckCircle2, FileText, Plane, PlayCircle, Tractor } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { CATEGORY_IMAGES } from '../../components/ui/ServiceCard';
import {
  clearServicesCache,
  fetchServices,
  getInstantAdminBookings,
  getInstantServices,
  setInstantAdminBookings,
} from '../../lib/dataApi';
import type { Booking, Service } from '../../types/database';

export function AdminBookingsPage() {
  const { lang, bi } = useLanguage();
  const { adminPhone, profile } = useAuth();
  const [services, setServices] = useState<Service[]>(() => getInstantServices());
  const [bookings, setBookings] = useState<Booking[]>(() => getInstantAdminBookings<Booking>());
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const selectedServiceId = searchParams.get('service');
  const [range, setRange] = useState<'7d' | 'today' | 'date'>('7d');
  const todayIso = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    input.focus();
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
      } catch {
        input.click();
      }
    } else {
      input.click();
    }
  };

  const effectiveAdminPhone = adminPhone || profile?.phone || '';

  const load = async () => {
    const [svcList, bRes] = await Promise.all([
      fetchServices(),
      supabase.rpc('admin_get_bookings', { p_admin_phone: effectiveAdminPhone }),
    ]);

    if (svcList.length > 0) setServices(svcList);
    if (Array.isArray(bRes.data)) {
      const rows = bRes.data as Booking[];
      setBookings(rows);
      setInstantAdminBookings(rows);
    }
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel('admin-live-stats')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => {
        clearServicesCache();
        void load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [effectiveAdminPhone]);

  const activeService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const last7Dates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    });
  }, []);

  const serviceBookings = useMemo(
    () => (activeService ? bookings.filter((b) => b.service_id === activeService.id) : []),
    [bookings, activeService]
  );

  const dayRows = useMemo(() => {
    const targetDates =
      range === 'today' ? [todayIso] : range === 'date' ? [selectedDate] : last7Dates;
    return targetDates.map((iso) => {
      const createdOnDay = serviceBookings.filter((b) => b.created_at.startsWith(iso));
      const booked = createdOnDay.length;
      const active = serviceBookings.filter(
        (b) =>
          (b.service_slots?.slot_date === iso || b.created_at.startsWith(iso)) &&
          (b.status === 'Requested' || b.status === 'Approved')
      ).length;
      const prebooked = createdOnDay.filter(
        (b) =>
          (b.service_slots?.slot_date || '') > iso &&
          (b.status === 'Requested' || b.status === 'Approved')
      ).length;
      return { iso, booked, active, prebooked, total: booked + active + prebooked };
    });
  }, [serviceBookings, range, selectedDate, last7Dates, todayIso]);

  const summary = useMemo(() => {
    const focusIso = range === 'date' ? selectedDate : todayIso;
    const scope =
      range === '7d'
        ? serviceBookings
        : serviceBookings.filter(
            (b) => b.created_at.startsWith(focusIso) || b.service_slots?.slot_date === focusIso
          );
    const booked =
      range === '7d'
        ? scope.length
        : serviceBookings.filter((b) => b.created_at.startsWith(focusIso)).length;
    const bookedToday = serviceBookings.filter((b) => b.created_at.startsWith(focusIso)).length;
    const active = scope.filter((b) => b.status === 'Requested' || b.status === 'Approved').length;
    const activeNow = serviceBookings.filter(
      (b) =>
        (range === '7d' || b.service_slots?.slot_date === focusIso || b.created_at.startsWith(focusIso)) &&
        (b.status === 'Requested' || b.status === 'Approved')
    ).length;
    const prebooked =
      range === '7d'
        ? scope.filter(
            (b) =>
              (b.service_slots?.slot_date || '') > todayIso &&
              (b.status === 'Requested' || b.status === 'Approved')
          ).length
        : serviceBookings
            .filter((b) => b.created_at.startsWith(focusIso))
            .filter(
              (b) =>
                (b.service_slots?.slot_date || '') > focusIso &&
                (b.status === 'Requested' || b.status === 'Approved')
            ).length;
    const nextDay = new Date(`${focusIso}T00:00:00`);
    nextDay.setDate(nextDay.getDate() + 1);
    const nextDayIso = nextDay.toISOString().split('T')[0];
    const prebookedTomorrow = serviceBookings.filter(
      (b) =>
        b.service_slots?.slot_date === nextDayIso &&
        (b.status === 'Requested' || b.status === 'Approved')
    ).length;

    return { booked, bookedToday, active, activeNow, prebooked, prebookedTomorrow, focusIso };
  }, [serviceBookings, range, selectedDate, todayIso]);

  const iconFor = (cat: string) => {
    if (cat === 'drone') return Plane;
    if (cat === 'crop_advice') return FileText;
    return Tractor;
  };

  // View 2: Separate internal stats view after clicking a specific service
  if (activeService) {
    return (
      <section aria-labelledby="stats-heading" className="flex flex-col gap-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  navigate(-1);
                } else {
                  setSearchParams({});
                }
                window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
              }}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#005F2C] hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {lang === 'te' ? 'అన్ని సేవలకు తిరిగి వెళ్ళండి' : 'Back to Services'}
            </button>
            <span className="text-xs font-semibold text-[#005F2C]">
              {lang === 'te' ? 'రోజువారీ గణాంకాలు (Day-to-Day Stats)' : 'Day-to-Day Stats'}
            </span>
            <h1 id="stats-heading" className="text-[24px] font-bold text-[#1B1C1A]">
              {bi(activeService.name_en, activeService.name_te)}
            </h1>
          </div>

          <div className="inline-flex w-full flex-wrap items-center gap-1 self-start rounded-xl border border-[#BECABC]/60 bg-[#F4F4F0] p-1 sm:w-auto sm:self-auto">
            <button
              type="button"
              onClick={() => setRange('7d')}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial sm:px-4 ${
                range === '7d' ? 'bg-white text-[#1B1C1A] shadow-sm' : 'text-[#3F493F]'
              }`}
            >
              {lang === 'te' ? 'గత 7 రోజులు' : 'Last 7 Days'}
            </button>
            <button
              type="button"
              onClick={() => setRange('today')}
              className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial sm:px-4 ${
                range === 'today' ? 'bg-white text-[#1B1C1A] shadow-sm' : 'text-[#3F493F]'
              }`}
            >
              {lang === 'te' ? 'ఈ రోజు' : 'Today'}
            </button>
            <div className="relative flex flex-1 items-center sm:flex-initial">
              <button
                type="button"
                onClick={openDatePicker}
                aria-label={lang === 'te' ? 'తేదీ ఎంచుకోండి' : 'Select date'}
                className={`inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:w-auto ${
                  range === 'date'
                    ? 'bg-white text-[#005F2C] shadow-sm'
                    : 'text-[#3F493F] hover:text-[#1B1C1A]'
                }`}
              >
                <Calendar className="h-4 w-4 text-[#005F2C]" aria-hidden="true" />
                <span className="tabular-nums">
                  {range === 'date'
                    ? selectedDate
                    : lang === 'te'
                    ? 'తేదీ ఎంచుకోండి'
                    : 'Pick Date'}
                </span>
              </button>
              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                    setRange('date');
                  }
                }}
                aria-label={lang === 'te' ? 'గణాంకాల తేదీ' : 'Stats date'}
                className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                tabIndex={-1}
              />
            </div>
          </div>
        </div>

        {/* 3 Core Dynamic Stat Cards (Compact 3-col strip on mobile, spacious on desktop) */}
        <div className="grid grid-cols-3 gap-2 md:gap-6">
          <article className="flex flex-col justify-between gap-2 rounded-2xl border border-[#BECABC]/60 bg-white p-3 shadow-sm md:gap-4 md:p-6">
            <div className="flex items-start justify-between gap-1">
              <div>
                <span className="hidden text-xs font-semibold text-[#3F493F] md:inline">Booked</span>
                <h2 className="text-xs font-bold leading-tight text-[#1B1C1A] md:text-lg">
                  {lang === 'te' ? 'బుక్ అయినవి' : 'Booked'}
                </h2>
              </div>
              <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-[#E9F4E6] text-[#005F2C] md:inline-flex">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
            </div>
            <div className="flex flex-col items-start gap-1 md:flex-row md:items-baseline md:justify-between">
              <p className="tabular-nums text-2xl font-bold text-[#1B1C1A] md:text-4xl">{summary.booked}</p>
              <span className="tabular-nums rounded-full bg-[#E9F4E6] px-2 py-0.5 text-[10px] font-medium text-[#005F2C] md:px-2.5 md:py-1 md:text-xs">
                {range === 'date'
                  ? `${summary.focusIso}: ${summary.bookedToday}`
                  : lang === 'te'
                  ? `ఈ రోజు: ${summary.bookedToday}`
                  : `Today: ${summary.bookedToday}`}
              </span>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-2 rounded-2xl border border-[#BECABC]/60 bg-white p-3 shadow-sm md:gap-4 md:p-6">
            <div className="flex items-start justify-between gap-1">
              <div>
                <span className="hidden text-xs font-semibold text-[#3F493F] md:inline">Active &amp; Running</span>
                <h2 className="text-xs font-bold leading-tight text-[#1B1C1A] md:text-lg">
                  {lang === 'te' ? 'యాక్టివ్ & రన్నింగ్' : 'Active & Running'}
                </h2>
              </div>
              <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-[#E9F4E6] text-[#167A3E] md:inline-flex">
                <PlayCircle className="h-6 w-6" aria-hidden="true" />
              </span>
            </div>
            <div className="flex flex-col items-start gap-1 md:flex-row md:items-baseline md:justify-between">
              <p className="tabular-nums text-2xl font-bold text-[#005F2C] md:text-4xl">{summary.active}</p>
              <span className="tabular-nums rounded-full bg-[#E9F4E6] px-2 py-0.5 text-[10px] font-medium text-[#005F2C] md:px-2.5 md:py-1 md:text-xs">
                {lang === 'te' ? `ఫీల్డ్‌లో: ${summary.activeNow}` : `In Field: ${summary.activeNow}`}
              </span>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-2 rounded-2xl border border-[#BECABC]/60 bg-white p-3 shadow-sm md:gap-4 md:p-6">
            <div className="flex items-start justify-between gap-1">
              <div>
                <span className="hidden text-xs font-semibold text-[#3F493F] md:inline">Pre-booked</span>
                <h2 className="text-xs font-bold leading-tight text-[#1B1C1A] md:text-lg">
                  {lang === 'te' ? 'ప్రీ-బుక్డ్' : 'Pre-booked'}
                </h2>
              </div>
              <button
                type="button"
                onClick={openDatePicker}
                title={lang === 'te' ? 'తేదీ ఎంచుకోండి' : 'Pick a date'}
                aria-label={lang === 'te' ? 'తేదీ ఎంచుకోండి' : 'Pick a date'}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[#FFEEDE] text-[#855300] transition-colors hover:bg-[#fbdcb8] active:scale-95 md:h-11 md:w-11 md:rounded-md"
              >
                <Calendar className="h-4 w-4 md:h-6 md:w-6" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-col items-start gap-1 md:flex-row md:items-baseline md:justify-between">
              <p className="tabular-nums text-2xl font-bold text-[#855300] md:text-4xl">{summary.prebooked}</p>
              <span className="tabular-nums rounded-full bg-[#FFEEDE] px-2 py-0.5 text-[10px] font-medium text-[#855300] md:px-2.5 md:py-1 md:text-xs">
                {lang === 'te' ? `రేపటికి: ${summary.prebookedTomorrow}` : `Tomorrow: ${summary.prebookedTomorrow}`}
              </span>
            </div>
          </article>
        </div>

        {/* Day-to-Day Breakdown Table */}
        <div className="overflow-hidden rounded-2xl border border-[#BECABC]/60 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BECABC]/60 px-4 py-3.5 sm:px-6 sm:py-4">
            <h3 className="text-base font-semibold text-[#1B1C1A]">
              {lang === 'te' ? 'రోజువారీ గణాంకాల పట్టిక' : 'Day-to-Day Breakdown'}
            </h3>
            <span className="tabular-nums font-mono text-xs text-[#3F493F]">
              {range === 'today'
                ? todayIso
                : range === 'date'
                ? selectedDate
                : `${last7Dates[last7Dates.length - 1]} – ${todayIso}`}
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-[#BECABC]/60 bg-[#F4F4F0]">
                <tr>
                  <th className="px-3 py-3 text-xs font-semibold text-[#3F493F] sm:px-6">
                    {lang === 'te' ? 'తేదీ' : 'Date'}
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-[#3F493F] sm:px-6">
                    {lang === 'te' ? 'బుక్ అయినవి' : 'Booked'}
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-[#3F493F] sm:px-6">
                    {lang === 'te' ? 'యాక్టివ్' : 'Active'}
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-[#3F493F] sm:px-6">
                    {lang === 'te' ? 'ప్రీ-బుక్డ్' : 'Pre-booked'}
                  </th>
                  <th className="px-3 py-3 text-right text-xs font-semibold text-[#3F493F] sm:px-6">
                    {lang === 'te' ? 'మొత్తం' : 'Total'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#BECABC]/40">
                {dayRows.map((row) => (
                  <tr key={row.iso} className="hover:bg-[#F4F4F0]/60">
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-[#1B1C1A] sm:px-6 sm:text-sm">
                      {row.iso === todayIso
                        ? `${row.iso} (${lang === 'te' ? 'ఈ రోజు' : 'Today'})`
                        : row.iso}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-xs text-[#1B1C1A] sm:px-6 sm:text-sm">
                      {row.booked}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-xs font-semibold text-[#005F2C] sm:px-6 sm:text-sm">
                      {row.active}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-xs font-semibold text-[#855300] sm:px-6 sm:text-sm">
                      {row.prebooked}
                    </td>
                    <td className="tabular-nums px-3 py-3 text-right text-xs font-semibold text-[#1B1C1A] sm:px-6 sm:text-sm">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    );
  }

  // View 1: Services Selection Grid only (stats open separately when a service is clicked)
  return (
    <section aria-labelledby="services-heading" className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 id="services-heading" className="text-[28px] font-bold leading-9 text-[#005F2C]">
            {lang === 'te' ? 'సేవలు' : 'Services'}
          </h1>
          <p className="mt-1 text-sm text-[#3F493F]">
            {lang === 'te'
              ? 'రోజువారీ బుకింగ్స్, యాక్టివ్ & రన్నింగ్ మరియు ప్రీ-బుక్డ్ గణాంకాలు చూడటానికి సేవపై క్లిక్ చేయండి.'
              : 'Click a service to open its separate day-to-day stats.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full border border-[#BECABC]/60 bg-[#F4F4F0] px-4 py-1.5 text-xs font-semibold text-[#3F493F] sm:self-auto">
          <span className="h-2 w-2 rounded-full bg-[#167A3E]" aria-hidden="true" />
          {services.length} {lang === 'te' ? 'సేవలు అందుబాటులో ఉన్నాయి' : 'services available'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {services.map((s) => {
          const Icon = iconFor(s.category);
          const img = s.image_url || CATEGORY_IMAGES[s.category] || '/images/paddy-field-hero.jpg';
          return (
            <article
              key={s.id}
              onClick={() => {
                setSearchParams({ service: s.id });
                window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSearchParams({ service: s.id });
                }
              }}
              className="flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border border-[#BECABC]/70 bg-white shadow-sm transition-colors hover:border-[#005F2C]"
            >
              <div className="relative h-44 w-full bg-[#EFEEEA]">
                <img src={img} alt={bi(s.name_en, s.name_te)} className="h-full w-full object-cover" />
                <span className="absolute left-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-md bg-white/95 text-[#1B1C1A] shadow-sm">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-6">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#167A3E]" aria-hidden="true" />
                    <span className="text-xs font-medium text-[#005F2C]">
                      {lang === 'te' ? 'అందుబాటులో ఉంది' : 'Available'}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-[#1B1C1A]">
                    {bi(s.name_en, s.name_te)}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#3F493F]">
                    {bi(s.description_en, s.description_te)}
                  </p>
                </div>

                <div className="flex items-baseline gap-1 rounded-md bg-[#F4F4F0] px-4 py-2">
                  <span className="tabular-nums text-lg font-bold text-[#1B1C1A]">₹{s.price_inr}</span>
                  <span className="text-xs text-[#3F493F]">/ {bi(s.unit_en, s.unit_te)}</span>
                </div>

                <button
                  type="button"
                  className="mt-auto inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#167A3E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#005F2C]"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  {lang === 'te' ? 'గణాంకాలు చూడండి' : 'View Stats'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
