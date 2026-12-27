import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { fetchServices, fetchServiceSlots } from '../../lib/dataApi';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { bookingInputSchema } from '../../lib/validation';
import type { Booking, Service, ServiceSlot } from '../../types/database';

export function BookServicePage() {
  const { lang, bi, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const preselectedId = searchParams.get('service') || '';

  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState(preselectedId);
  const [slots, setSlots] = useState<ServiceSlot[]>([]);
  const [slotId, setSlotId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    fetchServices().then((list) => {
      const available = list.filter((s) => s.is_available);
      setServices(available);
      if (preselectedId && available.some((s) => s.id === preselectedId)) {
        setServiceId(preselectedId);
        setStep(2);
      } else if (available[0] && !serviceId) {
        setServiceId(available[0].id);
      }
    });
  }, [preselectedId]);

  useEffect(() => {
    if (!serviceId) return;
    setLoadingSlots(true);
    setSlotId('');
    fetchServiceSlots(serviceId).then((data) => {
      setSlots(data);
      setLoadingSlots(false);
    });

    if (!isSupabaseConfigured) return;
    const channel = supabase
      .channel(`slots-${serviceId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_slots', filter: `service_id=eq.${serviceId}` },
        () => {
          fetchServiceSlots(serviceId).then(setSlots);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [serviceId]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId),
    [services, serviceId]
  );
  const selectedSlot = useMemo(() => slots.find((s) => s.id === slotId), [slots, slotId]);

  const handleConfirm = async () => {
    setError('');
    const parsed = bookingInputSchema.safeParse({ serviceId, slotId, quantity, notes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid booking details');
      return;
    }

    if (!isSupabaseConfigured) {
      setError('Supabase is not configured in .env');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('create_booking', {
        p_service_id: parsed.data.serviceId,
        p_slot_id: parsed.data.slotId,
        p_quantity: parsed.data.quantity,
        p_notes: parsed.data.notes || null,
      });
      if (rpcError) throw rpcError;
      setConfirmedBooking(data as Booking);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed. Please try another slot.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-extrabold text-fpo-green-dark sm:text-3xl">
        {t.farmerNav.book}
      </h1>

      {/* Accessible Progress Steps */}
      <nav aria-label="Booking progress" className="mt-4">
        <ol className="grid grid-cols-4 gap-2 text-center text-xs font-bold">
          {[
            { n: 1, en: '1. Service', te: '1. సేవ' },
            { n: 2, en: '2. Date & Slot', te: '2. తేదీ & స్లాట్' },
            { n: 3, en: '3. Review', te: '3. సమీక్ష' },
            { n: 4, en: '4. Done', te: '4. పూర్తి' },
          ].map((item) => (
            <li
              key={item.n}
              aria-current={step === item.n ? 'step' : undefined}
              className={`rounded-xl py-2 ${
                step === item.n
                  ? 'bg-fpo-green text-white'
                  : step > item.n
                  ? 'bg-fpo-green-light text-fpo-green-dark'
                  : 'bg-stone-100 text-stone-500'
              }`}
            >
              {lang === 'te' ? item.te : item.en}
            </li>
          ))}
        </ol>
      </nav>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}

      {step === 1 && (
        <div className="mt-6 space-y-4">
          <label htmlFor="book-service" className="block text-sm font-bold text-stone-800">
            {lang === 'te' ? 'సేవను ఎంచుకోండి' : 'Choose a Service'}
          </label>
          <select
            id="book-service"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base"
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {bi(s.name_en, s.name_te)} — ₹{s.price_inr} / {bi(s.unit_en, s.unit_te)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={!serviceId}
            className="btn-primary w-full"
          >
            {t.common.next}
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="mt-6 space-y-5">
          <div>
            <p className="text-sm font-bold text-stone-800">
              {lang === 'te' ? 'అందుబాటులో ఉన్న తేదీ & సమయం ఎంచుకోండి' : 'Select Available Date & Slot'}
            </p>
            {loadingSlots ? (
              <p className="mt-3 text-sm text-stone-600">{t.common.loading}</p>
            ) : slots.length === 0 ? (
              <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                {lang === 'te'
                  ? 'ఈ సేవకు ఇంకా స్లాట్‌లు జోడించబడలేదు. దయచేసి FPO సిబ్బందిని సంప్రదించండి.'
                  : 'No upcoming slots found for this service yet. Staff can add slots in Admin.'}
              </p>
            ) : (
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {slots.map((slot) => {
                  const remaining = slot.max_capacity - slot.booked_count;
                  const disabled = slot.is_blocked || remaining <= 0;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSlotId(slot.id)}
                      className={`flex min-h-14 flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                        slotId === slot.id
                          ? 'border-fpo-green bg-fpo-green-light ring-2 ring-fpo-green'
                          : disabled
                          ? 'cursor-not-allowed border-stone-200 bg-stone-100 opacity-50'
                          : 'border-stone-300 bg-white hover:bg-stone-50'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
                        <Calendar className="h-4 w-4 text-fpo-green" aria-hidden="true" />
                        {slot.slot_date}
                      </span>
                      <span className="text-xs font-medium text-stone-700">
                        {bi(slot.label_en, slot.label_te)}
                      </span>
                      <span className="mt-1 text-xs font-bold text-fpo-soil">
                        {disabled
                          ? lang === 'te'
                            ? 'పూర్తయింది'
                            : 'Full / Blocked'
                          : lang === 'te'
                          ? `మిగిలినవి: ${remaining}`
                          : `${remaining} left`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="book-qty" className="mb-1.5 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'పరిమాణం (గంటలు / బస్తాలు / నమూనాలు)' : 'Quantity (hours / bags / samples)'}
            </label>
            <input
              id="book-qty"
              type="number"
              min={1}
              max={100}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
            />
          </div>

          <div>
            <label htmlFor="book-notes" className="mb-1.5 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'గమనిక (ఐచ్ఛికం)' : 'Notes (optional)'}
            </label>
            <textarea
              id="book-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-base"
            />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1">
              {t.common.back}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              disabled={!slotId}
              className="btn-primary flex-1"
            >
              {t.common.next}
            </button>
          </div>
        </div>
      )}

      {step === 3 && selectedService && selectedSlot && (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl bg-fpo-cream p-5 space-y-2 text-sm">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <ClipboardCheck className="h-5 w-5 text-fpo-green" aria-hidden="true" />
              {lang === 'te' ? 'మీ బుకింగ్ వివరాలు సరిచూడండి' : 'Review Your Booking'}
            </h2>
            <p>
              <strong>{lang === 'te' ? 'సేవ:' : 'Service:'}</strong>{' '}
              {bi(selectedService.name_en, selectedService.name_te)}
            </p>
            <p>
              <strong>{lang === 'te' ? 'తేదీ & సమయం:' : 'Date & Slot:'}</strong>{' '}
              {selectedSlot.slot_date} ({bi(selectedSlot.label_en, selectedSlot.label_te)})
            </p>
            <p>
              <strong>{lang === 'te' ? 'పరిమాణం:' : 'Quantity:'}</strong> {quantity}
            </p>
            <p>
              <strong>{lang === 'te' ? 'అంచనా మొత్తం:' : 'Estimated Total:'}</strong> ₹
              {selectedService.price_inr * quantity}
            </p>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary flex-1">
              {t.common.back}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="btn-primary flex-1"
            >
              {submitting ? t.common.loading : t.common.confirm}
            </button>
          </div>
        </div>
      )}

      {step === 4 && confirmedBooking && (
        <div role="status" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-fpo-green" aria-hidden="true" />
          <h2 className="mt-3 text-xl font-extrabold text-fpo-green-dark">
            {lang === 'te' ? 'బుకింగ్ అభ్యర్థన నమోదైంది!' : 'Booking Requested!'}
          </h2>
          <p className="mt-2 text-sm text-stone-700">
            {lang === 'te' ? 'మీ బుకింగ్ ID:' : 'Your Booking ID:'}
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold text-stone-900">
            {confirmedBooking.booking_code}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link to="/farmer/bookings" className="btn-primary flex-1">
              {t.farmerNav.bookings}
            </Link>
            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setSlotId('');
                setStep(1);
              }}
              className="btn-secondary flex-1"
            >
              {lang === 'te' ? 'మరో బుకింగ్' : 'Book Another'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
