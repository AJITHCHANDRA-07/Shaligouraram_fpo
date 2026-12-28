import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, ClipboardCheck, Clock, Search } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { fetchServices } from '../../lib/dataApi';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { normalizeIndianPhone, phoneSchema } from '../../lib/validation';
import { LAND_ACRE_OPTIONS, SHALIGOURARAM_VILLAGES } from '../../data/mandalData';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Booking, BookingStatus, Service } from '../../types/database';

interface CreateBookingResult {
  booking: Booking;
  dispatch_whatsapp: string;
  dispatch_email: string;
}

interface StatusLookupResult {
  booking_code: string;
  status: BookingStatus;
  rejection_reason: string | null;
  service_en: string;
  service_te: string;
  slot_date: string;
  village: string;
  land_acres: number;
  notes: string | null;
}

function format12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function BookServicePage() {
  const { lang, bi, t } = useLanguage();
  const { profile } = useAuth();
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const preselectedId = searchParams.get('service') || '';
  const stepParam = searchParams.get('step');
  const viewMode: 'form' | 'preview' | 'confirmed' | 'status' =
    stepParam === 'preview' || stepParam === 'confirmed' || stepParam === 'status'
      ? stepParam
      : 'form';

  const setViewMode = (nextMode: 'form' | 'preview' | 'confirmed' | 'status') => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextMode === 'form') {
        next.delete('step');
      } else {
        next.set('step', nextMode);
      }
      return next;
    });
  };

  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState(preselectedId);
  const [farmerPhone, setFarmerPhone] = useState(profile?.phone?.replace('+91', '') || '');
  const [village, setVillage] = useState(profile?.village || '');
  const [landAcres, setLandAcres] = useState<number>(
    profile?.land_acres && profile.land_acres >= 0.5 && profile.land_acres <= 10
      ? Math.round(profile.land_acres * 2) / 2
      : 1
  );

  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  const openNativePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    input.focus();
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
      } catch {
        // Ignore if browser blocks showPicker
      }
    }
  };

  const [selectedDate, setSelectedDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [preferredTime, setPreferredTime] = useState('07:00');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedResult, setConfirmedResult] = useState<CreateBookingResult | null>(null);
  const [statusLookup, setStatusLookup] = useState<StatusLookupResult | null>(null);
  const [lookupCode, setLookupCode] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [viewMode]);

  useEffect(() => {
    if (profile?.phone && !farmerPhone) setFarmerPhone(profile.phone.replace('+91', ''));
    if (profile?.village && !village) setVillage(profile.village);
  }, [profile]);

  useEffect(() => {
    fetchServices().then((list) => {
      const available = list.filter((s) => s.is_available);
      setServices(available);
      if (slug) {
        const bySlug = available.find((s) => s.slug === slug);
        if (bySlug) setServiceId(bySlug.id);
      } else if (preselectedId && available.some((s) => s.id === preselectedId)) {
        setServiceId(preselectedId);
      } else {
        setServiceId('');
      }
      setConfirmedResult(null);
      setError('');
    });
  }, [slug, preselectedId]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId]
  );

  const selectedVillageLabel = useMemo(() => {
    const found = SHALIGOURARAM_VILLAGES.find((v) => v.en === village);
    if (!found) return village;
    return lang === 'te' ? found.te : found.en;
  }, [village, lang]);

  const handleOpenPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const phoneCheck = phoneSchema.safeParse(farmerPhone);
    if (!phoneCheck.success) {
      setError(
        lang === 'te'
          ? 'దయచేసి సరైన 10 అంకెల మొబైల్ నంబర్ నమోదు చేయండి'
          : 'Enter a valid 10-digit Indian mobile number'
      );
      return;
    }
    if (!village) {
      setError(lang === 'te' ? 'దయచేసి మీ గ్రామాన్ని ఎంచుకోండి' : 'Please select your village');
      return;
    }
    if (!selectedDate) {
      setError(lang === 'te' ? 'దయచేసి తేదీని ఎంచుకోండి' : 'Please select a date');
      return;
    }
    if (!preferredTime) {
      setError(lang === 'te' ? 'దయచేసి సమయాన్ని ఎంచుకోండి' : 'Please select arrival time');
      return;
    }
    setViewMode('preview');
  };

  const handleConfirm = async () => {
    if (!selectedService) return;
    setError('');

    if (!isSupabaseConfigured) {
      setError('Supabase is not configured in .env');
      return;
    }

    const hour = Number(preferredTime.split(':')[0] || 7);
    const timeWindow = hour < 12 ? 'morning' : 'afternoon';

    setSubmitting(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('create_booking', {
        p_service_id: selectedService.id,
        p_slot_date: selectedDate,
        p_time_window: timeWindow,
        p_quantity: 1,
        p_notes: `Arrival Time: ${format12Hour(preferredTime)}`,
        p_farmer_phone: normalizeIndianPhone(farmerPhone),
        p_village: village,
        p_land_acres: landAcres,
      });
      if (rpcError) throw new Error(rpcError.message || 'Booking failed');

      const result = data as CreateBookingResult;
      setConfirmedResult(result);
      setLookupCode(result.booking.booking_code);
      setViewMode('confirmed');

      // Backend-only dispatch via Supabase Edge Function (zero browser redirect)
      supabase.functions
        .invoke('dispatch-booking', {
          body: {
            booking_code: result.booking.booking_code,
            service_name: selectedService.name_en,
            farmer_phone: normalizeIndianPhone(farmerPhone),
            village,
            land_acres: landAcres,
            slot_date: selectedDate,
            arrival_time: format12Hour(preferredTime),
            dispatch_whatsapp: result.dispatch_whatsapp,
            dispatch_email: result.dispatch_email,
          },
        })
        .catch(() => {
          // Non-blocking background dispatch
        });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
      setViewMode('form');
    } finally {
      setSubmitting(false);
    }
  };

  const checkStatus = async (codeToCheck: string) => {
    setError('');
    const { data, error: err } = await supabase.rpc('get_booking_status', {
      p_booking_code: codeToCheck.trim(),
    });
    if (err || !data) {
      setError(
        lang === 'te' ? 'బుకింగ్ ID కనుగొనబడలేదు.' : 'Booking ID not found.'
      );
      setStatusLookup(null);
      return;
    }
    setStatusLookup(data as StatusLookupResult);
    setViewMode('status');
  };

  const minDate = new Date().toISOString().split('T')[0];

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-4 shadow-sm md:p-8">
      <h1 className="text-2xl font-semibold text-fpo-green-dark sm:text-3xl">
        {t.farmerNav.book}
      </h1>
      <p className="mt-1 text-sm text-stone-600">
        {lang === 'te'
          ? 'అన్ని వివరాలు ఒకే ఫారమ్‌లో నమోదు చేసి సబ్మిట్ నొక్కండి.'
          : 'Enter your mobile, village, acres, date, and arrival time in one simple form.'}
      </p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}

      {viewMode === 'form' && !selectedService && (
        <div className="mt-6 space-y-3">
          <p className="text-sm font-medium text-stone-700">
            {lang === 'te' ? 'బుక్ చేయడానికి ఒక సేవను ఎంచుకోండి:' : 'Select a service to open its booking form:'}
          </p>
          <div className="grid gap-3">
            {services.map((s) => (
              <Link
                key={s.id}
                to={`/book/${encodeURIComponent(s.slug)}`}
                className="flex items-center justify-between rounded-xl border border-stone-200 bg-fpo-cream px-4 py-3.5 hover:border-fpo-green"
              >
                <span className="font-semibold text-stone-900">{bi(s.name_en, s.name_te)}</span>
                <span className="tabular-nums text-sm font-semibold text-fpo-green-dark">
                  ₹{s.price_inr} / {bi(s.unit_en, s.unit_te)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {viewMode === 'form' && selectedService && (
        <form onSubmit={handleOpenPreview} className="mt-6 space-y-5" noValidate>
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-fpo-green-light/60 px-4 py-3">
            <div>
              <p className="text-xs font-medium text-fpo-green-dark">
                {lang === 'te' ? 'ఎంచుకున్న సేవ' : 'Selected Service'}
              </p>
              <p className="text-base font-semibold text-stone-900">
                {bi(selectedService.name_en, selectedService.name_te)}
              </p>
            </div>
            <span className="tabular-nums text-sm font-semibold text-fpo-green-dark">
              ₹{selectedService.price_inr} / {bi(selectedService.unit_en, selectedService.unit_te)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:gap-4">
            <div>
              <label htmlFor="book-phone" className="mb-1.5 block text-sm font-semibold text-stone-800">
                {lang === 'te' ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
              </label>
              <input
                id="book-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={farmerPhone}
                onChange={(e) => setFarmerPhone(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
            </div>

            <div>
              <label htmlFor="book-village" className="mb-1.5 block text-sm font-semibold text-stone-800">
                {lang === 'te' ? 'గ్రామం *' : 'Village *'}
              </label>
              <select
                id="book-village"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base"
                required
              >
                <option value="">{lang === 'te' ? '-- గ్రామం ఎంచుకోండి --' : '-- Select Village --'}</option>
                {SHALIGOURARAM_VILLAGES.map((v) => (
                  <option key={v.en} value={v.en}>
                    {lang === 'te' ? v.te : v.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="book-acres" className="mb-1.5 block text-sm font-semibold text-stone-800">
              {lang === 'te' ? 'భూమి విస్తీర్ణం (0.5 – 10 ఎకరాలు) *' : 'Land Area (0.5 – 10 Acres) *'}
            </label>
            <select
              id="book-acres"
              value={landAcres}
              onChange={(e) => setLandAcres(Number(e.target.value))}
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base"
              required
            >
              {LAND_ACRE_OPTIONS.map((ac) => (
                <option key={ac} value={ac}>
                  {ac} {lang === 'te' ? 'ఎకరాలు' : ac === 1 ? 'acre' : 'acres'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:gap-4">
            <div>
              <label htmlFor="book-date" className="mb-1.5 block text-sm font-semibold text-stone-800">
                {lang === 'te' ? 'తేదీ ఎంచుకోండి *' : 'Select Date *'}
              </label>
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => openNativePicker(dateInputRef.current)}
                  aria-label={lang === 'te' ? 'తేదీ క్యాలెండర్ తెరవండి' : 'Open date calendar'}
                  className="absolute left-1.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-fpo-green transition-colors hover:bg-fpo-green/10 active:scale-95"
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </button>
                <input
                  ref={dateInputRef}
                  id="book-date"
                  type="date"
                  min={minDate}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  onClick={() => openNativePicker(dateInputRef.current)}
                  className="min-h-12 w-full cursor-pointer rounded-xl border border-stone-300 bg-white pl-11 pr-3 text-base"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="book-time" className="mb-1.5 block text-sm font-semibold text-stone-800">
                {lang === 'te' ? 'ఎప్పుడు రావాలి (సమయం) *' : 'When to Come (Start Time) *'}
              </label>
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => openNativePicker(timeInputRef.current)}
                  aria-label={lang === 'te' ? 'సమయం ఎంచుకోండి' : 'Open time picker'}
                  className="absolute left-1.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-fpo-green transition-colors hover:bg-fpo-green/10 active:scale-95"
                >
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </button>
                <input
                  ref={timeInputRef}
                  id="book-time"
                  type="time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  onClick={() => openNativePicker(timeInputRef.current)}
                  className="min-h-12 w-full cursor-pointer rounded-xl border border-stone-300 bg-white pl-11 pr-3 text-base"
                  required
                />
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full">
            {t.common.submit}
          </button>
        </form>
      )}

      {viewMode === 'preview' && selectedService && (
        <div className="mt-6 space-y-4">
          <div className="space-y-2 rounded-2xl bg-fpo-cream p-5 text-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900">
              <ClipboardCheck className="h-5 w-5 text-fpo-green" aria-hidden="true" />
              {lang === 'te' ? 'బుకింగ్ ప్రివ్యూ & నిర్ధారణ' : 'Preview & Confirm Booking'}
            </h2>
            <p>
              <strong>{lang === 'te' ? 'సేవ:' : 'Service:'}</strong>{' '}
              {bi(selectedService.name_en, selectedService.name_te)}
            </p>
            <p>
              <strong>{lang === 'te' ? 'మొబైల్:' : 'Mobile:'}</strong>{' '}
              {normalizeIndianPhone(farmerPhone)}
            </p>
            <p>
              <strong>{lang === 'te' ? 'గ్రామం:' : 'Village:'}</strong> {selectedVillageLabel}
            </p>
            <p>
              <strong>{lang === 'te' ? 'భూమి:' : 'Land Area:'}</strong> {landAcres}{' '}
              {lang === 'te' ? 'ఎకరాలు' : 'acres'}
            </p>
            <p>
              <strong>{lang === 'te' ? 'తేదీ:' : 'Date:'}</strong> {selectedDate}
            </p>
            <p>
              <strong>{lang === 'te' ? 'రావలసిన సమయం:' : 'When to Come:'}</strong>{' '}
              {format12Hour(preferredTime)}
            </p>
            <p className="tabular-nums">
              <strong>{lang === 'te' ? 'ధర:' : 'Rate:'}</strong> ₹{selectedService.price_inr} /{' '}
              {bi(selectedService.unit_en, selectedService.unit_te)}
            </p>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setViewMode('form')} className="btn-secondary flex-1">
              {t.common.back}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="btn-primary flex-1"
            >
              {submitting ? t.common.loading : lang === 'te' ? 'బుకింగ్ నిర్ధారించండి' : 'Confirm Booking'}
            </button>
          </div>
        </div>
      )}

      {viewMode === 'confirmed' && confirmedResult && (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-fpo-green" aria-hidden="true" />
          <h2 className="mt-3 text-xl font-semibold text-fpo-green-dark">
            {lang === 'te' ? 'బుకింగ్ నిర్ధారించబడింది' : 'Booking Confirmed'}
          </h2>
          <p className="mt-2 text-sm text-stone-700">
            {lang === 'te' ? 'మీ బుకింగ్ ID:' : 'Your Booking ID:'}
          </p>
          <p className="tabular-nums mt-1 font-mono text-2xl font-semibold text-stone-900">
            {confirmedResult.booking.booking_code}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => checkStatus(confirmedResult.booking.booking_code)}
              className="btn-primary flex-1"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {lang === 'te' ? 'బుకింగ్ స్థితి చూడండి' : 'Check Booking Status'}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedResult(null);
                setViewMode('form');
              }}
              className="btn-secondary flex-1"
            >
              {lang === 'te' ? 'మరో బుకింగ్' : 'Book Another'}
            </button>
          </div>
        </div>
      )}

      {viewMode === 'status' && statusLookup && (
        <div className="mt-6 space-y-4 rounded-2xl border border-stone-200 bg-fpo-cream p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-base font-semibold text-fpo-soil">
              {statusLookup.booking_code}
            </span>
            <StatusBadge status={statusLookup.status} />
          </div>
          <p className="text-base font-semibold text-stone-900">
            {bi(statusLookup.service_en, statusLookup.service_te)}
          </p>
          <p className="text-sm text-stone-700">
            {statusLookup.slot_date} • {statusLookup.land_acres} {lang === 'te' ? 'ఎకరాలు' : 'acres'}
            {statusLookup.notes ? ` • ${statusLookup.notes}` : ''}
          </p>
          {statusLookup.status === 'Rejected' && statusLookup.rejection_reason && (
            <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
              {lang === 'te' ? 'కారణం:' : 'Reason:'} {statusLookup.rejection_reason}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="SG-2026-00101"
              className="min-h-11 flex-1 rounded-xl border border-stone-300 bg-white px-3 text-sm"
            />
            <button
              type="button"
              onClick={() => checkStatus(lookupCode)}
              className="btn-secondary min-h-11 px-4 text-sm"
            >
              {lang === 'te' ? 'రిఫ్రెష్' : 'Refresh'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
