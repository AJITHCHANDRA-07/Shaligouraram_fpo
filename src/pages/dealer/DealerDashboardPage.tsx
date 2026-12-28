import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, MessageCircle, Plus, Send, Truck, UserPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../lib/i18n';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type {
  Booking,
  BookingStatus,
  DealerDriver,
  Service,
  ServiceCategory,
} from '../../types/database';

export function DealerDashboardPage() {
  const { user, profile, dealer, isDealer, isAdmin, refreshProfile } = useAuth();
  const { lang, bi } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: 'bookings' | 'drivers' | 'services' =
    tabParam === 'drivers' || tabParam === 'services' ? tabParam : 'bookings';
  const setTab = (nextTab: 'bookings' | 'drivers' | 'services') => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === 'bookings') {
        next.delete('tab');
      } else {
        next.set('tab', nextTab);
      }
      return next;
    });
  };
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [drivers, setDrivers] = useState<DealerDriver[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<Record<string, string>>({});
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [driverAadhar, setDriverAadhar] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [error, setError] = useState('');

  // Dealer access application state (for unapproved users)
  const [reqOwnerName, setReqOwnerName] = useState(profile?.full_name || '');
  const [reqBizName, setReqBizName] = useState('');
  const [reqPhone, setReqPhone] = useState(profile?.phone || '');
  const [reqVillage, setReqVillage] = useState(profile?.village || 'Shaligouraram');
  const [reqCategory, setReqCategory] = useState<ServiceCategory>('machinery');
  const [reqSubmitting, setReqSubmitting] = useState(false);

  const loadAll = async () => {
    if (!isSupabaseConfigured || (!isDealer && !isAdmin)) return;
    let bQuery = supabase
      .from('bookings')
      .select(
        '*, services(name_en, name_te), service_slots(slot_date, label_en, label_te), profiles!bookings_farmer_id_fkey(full_name, phone, village), dealer_drivers(id, driver_name, whatsapp_phone, vehicle_no)'
      )
      .order('created_at', { ascending: false });

    if (dealer) bQuery = bQuery.eq('dealer_id', dealer.id);
    const { data: bData } = await bQuery;
    if (bData) setBookings(bData as Booking[]);

    if (dealer) {
      const { data: dData } = await supabase
        .from('dealer_drivers')
        .select('*')
        .eq('dealer_id', dealer.id)
        .order('created_at', { ascending: false });
      if (dData) setDrivers(dData as DealerDriver[]);

      const { data: sData } = await supabase
        .from('services')
        .select('*')
        .eq('dealer_id', dealer.id)
        .order('sort_order');
      if (sData) setServices(sData as Service[]);
    }
  };

  useEffect(() => {
    loadAll();
    if (!isSupabaseConfigured || (!isDealer && !isAdmin)) return;
    const channel = supabase
      .channel('dealer-live-bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        () => loadAll()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dealer?.id, isDealer, isAdmin]);

  const submitDealerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured) return;
    setError('');
    setReqSubmitting(true);
    try {
      await supabase
        .from('profiles')
        .update({ full_name: reqOwnerName.trim(), village: reqVillage.trim() })
        .eq('id', user.id);

      const { error: dErr } = await supabase.from('dealers').insert({
        owner_id: user.id,
        business_name_en: reqBizName.trim(),
        business_name_te: reqBizName.trim(),
        service_category: reqCategory,
        phone: reqPhone.trim(),
        village: reqVillage.trim(),
        is_active: false,
      });
      if (dErr) throw dErr;
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit dealer request');
    } finally {
      setReqSubmitting(false);
    }
  };

  // Gate 1: Dealer submitted request but FPO Admin hasn't approved yet
  if (dealer && !dealer.is_active && !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-fpo-harvest-light text-fpo-harvest-dark">
            <Clock className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-stone-900">
            {lang === 'te'
              ? 'మీ డీలర్ అభ్యర్థన పరిశీలనలో ఉంది'
              : 'Dealer Access Pending Admin Approval'}
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            {lang === 'te'
              ? 'FPO అడ్మిన్ మీ పేరు, మొబైల్ నంబర్ మరియు సేవా వివరాలను తనిఖీ చేసి ఆమోదించిన తర్వాతే డీలర్ డ్యాష్‌బోర్డ్ తెరుచుకుంటుంది.'
              : 'An FPO Admin will verify your name, mobile number, and service category before activating your Dealer Dashboard.'}
          </p>
          <div className="mt-5 rounded-2xl bg-fpo-cream p-4 text-left text-sm space-y-1">
            <p><strong>Business:</strong> {dealer.business_name_en}</p>
            <p><strong>Phone:</strong> {dealer.phone}</p>
            <p><strong>Category:</strong> {dealer.service_category}</p>
            <p><strong>Village:</strong> {dealer.village}</p>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: Logged-in user hasn't requested Dealer Access yet
  if (!isDealer && !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-extrabold text-fpo-green-dark">
            {lang === 'te' ? 'డీలర్ యాక్సెస్ కోసం అభ్యర్థన' : 'Request Dealer Access'}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {lang === 'te'
              ? 'ట్రాక్టర్, డ్రోన్ లేదా ఇతర సేవల యజమానులు తమ వివరాలు పంపండి. FPO అడ్మిన్ ఆమోదం తర్వాత యాక్సెస్ లభిస్తుంది.'
              : 'Submit your details below. Access is granted only after FPO Admin verifies your mobile number and name.'}
          </p>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

          <form onSubmit={submitDealerRequest} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-800">Owner Full Name *</label>
              <input
                type="text"
                value={reqOwnerName}
                onChange={(e) => setReqOwnerName(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-800">Dealer / Business Name *</label>
              <input
                type="text"
                placeholder="e.g. Sri Sai Tractor / Drone Services"
                value={reqBizName}
                onChange={(e) => setReqBizName(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-bold text-stone-800">Mobile Number *</label>
                <input
                  type="tel"
                  value={reqPhone}
                  onChange={(e) => setReqPhone(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-stone-800">Village *</label>
                <input
                  type="text"
                  value={reqVillage}
                  onChange={(e) => setReqVillage(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                  required
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-800">Service Category *</label>
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as ServiceCategory)}
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base"
              >
                <option value="machinery">Tractor & Machinery Hire</option>
                <option value="drone">Agri-Drone Spraying</option>
                <option value="sprayer_drip">Drip & Power Sprayer</option>
                <option value="inputs">Seeds & Fertilisers</option>
                <option value="soil_testing">Soil Testing</option>
                <option value="crop_advice">Crop Advice</option>
                <option value="produce_selling">Produce Selling</option>
                <option value="transport_storage">Transport & Storage</option>
              </select>
            </div>
            <button type="submit" disabled={reqSubmitting} className="btn-primary w-full">
              <Send className="h-5 w-5" aria-hidden="true" />
              {reqSubmitting ? 'Submitting...' : 'Submit for Admin Approval'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const updateBooking = async (
    bookingId: string,
    status: BookingStatus,
    markWhatsapp = false
  ) => {
    setError('');
    const { error: err } = await supabase.rpc('admin_update_booking_status', {
      p_booking_id: bookingId,
      p_status: status,
      p_rejection_reason: status === 'Rejected' ? rejectReasons[bookingId] || '' : null,
      p_driver_id: selectedDriver[bookingId] || null,
      p_mark_whatsapp_sent: markWhatsapp,
    });
    if (err) setError(err.message);
    else loadAll();
  };

  const sendWhatsAppToDriver = async (b: Booking) => {
    const driverId = selectedDriver[b.id] || b.assigned_driver_id;
    const drv = drivers.find((d) => d.id === driverId) || b.dealer_drivers;
    if (!drv) {
      setError(
        lang === 'te'
          ? 'ముందుగా డ్రైవర్‌ను ఎంచుకోండి.'
          : 'Please select a driver before sending WhatsApp dispatch.'
      );
      return;
    }

    const cleanPhone = drv.whatsapp_phone.replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = [
      `*Shaligouraram FPO — Job Dispatch*`,
      `Booking ID: ${b.booking_code}`,
      `Service: ${b.services?.name_en || ''}`,
      `Farmer: ${b.profiles?.full_name || 'Member'} (${b.profiles?.phone || ''})`,
      `Village: ${b.profiles?.village || 'Shaligouraram'}`,
      `Date & Slot: ${b.service_slots?.slot_date || ''} (${b.service_slots?.label_en || ''})`,
      `Qty: ${b.quantity}`,
      b.notes ? `Notes: ${b.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    await updateBooking(b.id, b.status === 'Requested' ? 'Approved' : b.status, true);
  };

  const addDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealer) return;
    setError('');
    const { error: err } = await supabase.from('dealer_drivers').insert({
      dealer_id: dealer.id,
      driver_name: driverName.trim(),
      whatsapp_phone: driverPhone.trim(),
      license_no: driverLicense.trim(),
      aadhar_number: driverAadhar.trim(),
      email: driverEmail.trim() || null,
      vehicle_no: vehicleNo.trim() || null,
    });
    if (err) setError(err.message);
    else {
      setDriverName('');
      setDriverPhone('');
      setDriverLicense('');
      setDriverAadhar('');
      setDriverEmail('');
      setVehicleNo('');
      loadAll();
    }
  };

  const toggleService = async (s: Service) => {
    await supabase.from('services').update({ is_available: !s.is_available }).eq('id', s.id);
    loadAll();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fpo-soil text-white">
              <Truck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold text-stone-900">
                {dealer ? bi(dealer.business_name_en, dealer.business_name_te) : 'Dealer Dashboard'}
              </h1>
              <p className="text-xs font-semibold text-fpo-green-dark">
                {lang === 'te'
                  ? 'బుకింగ్స్ ఆమోదించండి • డ్రైవర్లకు WhatsApp ద్వారా పని పంపండి'
                  : 'Approve bookings • Assign drivers • Send 1-tap WhatsApp dispatch'}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            {(['bookings', 'drivers', 'services'] as const).map((tKey) => (
              <button
                key={tKey}
                type="button"
                onClick={() => setTab(tKey)}
                className={`min-h-11 rounded-xl px-4 text-sm font-bold capitalize ${
                  tab === tKey
                    ? 'bg-fpo-green text-white'
                    : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                }`}
              >
                {tKey}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}

      {tab === 'bookings' && (
        <div className="grid gap-4">
          {bookings.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-stone-600">
              {lang === 'te' ? 'మీ సేవకు ఇంకా బుకింగ్స్ లేవు.' : 'No bookings for your service yet.'}
            </p>
          ) : (
            bookings.map((b) => (
              <article key={b.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-extrabold text-fpo-soil">
                      {b.booking_code}
                    </span>
                    <span className="ml-3 font-bold text-stone-900">
                      {b.profiles?.full_name || 'Farmer'} • {b.profiles?.phone}
                    </span>
                    {b.profiles?.village && (
                      <span className="ml-2 text-xs text-stone-600">({b.profiles.village})</span>
                    )}
                  </div>
                  <StatusBadge status={b.status} />
                </div>

                <p className="mt-2 text-sm font-semibold text-stone-800">
                  {b.services ? bi(b.services.name_en, b.services.name_te) : ''} •{' '}
                  {b.service_slots?.slot_date} ({b.service_slots?.label_en}) • Qty: {b.quantity}
                </p>
                {b.whatsapp_sent_at && (
                  <p className="mt-1 text-xs font-bold text-emerald-700">
                    WhatsApp dispatched at {new Date(b.whatsapp_sent_at).toLocaleString()}
                  </p>
                )}

                {(b.status === 'Requested' || b.status === 'Approved') && (
                  <div className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-3 lg:flex-row lg:items-center">
                    <select
                      value={selectedDriver[b.id] || b.assigned_driver_id || ''}
                      onChange={(e) =>
                        setSelectedDriver((prev) => ({ ...prev, [b.id]: e.target.value }))
                      }
                      className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm"
                    >
                      <option value="">
                        {lang === 'te' ? '-- డ్రైవర్‌ను ఎంచుకోండి --' : '-- Select Driver --'}
                      </option>
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.driver_name} ({d.whatsapp_phone})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => sendWhatsAppToDriver(b)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {lang === 'te' ? 'డ్రైవర్‌కు WhatsApp పంపండి' : 'Send WhatsApp to Driver'}
                    </button>

                    {b.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => updateBooking(b.id, 'Completed')}
                        className="btn-primary min-h-11 px-4 py-2 text-sm"
                      >
                        Mark Completed
                      </button>
                    )}

                    <input
                      type="text"
                      placeholder="Rejection reason"
                      value={rejectReasons[b.id] || ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [b.id]: e.target.value }))
                      }
                      className="min-h-11 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => updateBooking(b.id, 'Rejected')}
                      className="btn-secondary min-h-11 border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'drivers' && (
        <div className="space-y-4">
          <form onSubmit={addDriver} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Driver Name *"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="tel"
              placeholder="Mobile / WhatsApp Number *"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="text"
              placeholder="Driving / Pilot License No *"
              value={driverLicense}
              onChange={(e) => setDriverLicense(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{12}"
              maxLength={12}
              placeholder="Aadhaar Number (12 digits) *"
              value={driverAadhar}
              onChange={(e) => setDriverAadhar(e.target.value.replace(/\D/g, '').slice(0, 12))}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
              required
            />
            <input
              type="email"
              placeholder="Driver Email (optional)"
              value={driverEmail}
              onChange={(e) => setDriverEmail(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Vehicle / Drone ID"
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
            />
            <button type="submit" className="btn-primary min-h-11 text-sm sm:col-span-3">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Register Driver Under My Dealership
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drivers.map((d) => {
              const driverJobs = bookings.filter((b) => b.assigned_driver_id === d.id);
              const activeCount = driverJobs.filter(
                (b) => b.status === 'Requested' || b.status === 'Approved'
              ).length;
              const completedCount = driverJobs.filter((b) => b.status === 'Completed').length;

              return (
                <div key={d.id} className="rounded-2xl border border-stone-200 bg-white p-4">
                  <p className="font-semibold text-stone-900">{d.driver_name}</p>
                  <p className="text-sm text-stone-700">{d.whatsapp_phone}</p>
                  {d.license_no && <p className="mt-1 text-xs text-stone-600">License: {d.license_no}</p>}
                  {d.aadhar_number && (
                    <p className="text-xs text-stone-600">
                      Aadhaar: XXXX-XXXX-{d.aadhar_number.slice(-4)}
                    </p>
                  )}
                  {d.email && <p className="text-xs text-stone-600">{d.email}</p>}
                  {d.vehicle_no && <p className="text-xs font-semibold text-fpo-soil">{d.vehicle_no}</p>}

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-fpo-cream p-2.5 text-center">
                    <div>
                      <p className="tabular-nums text-base font-semibold text-stone-900">{driverJobs.length}</p>
                      <p className="text-[11px] text-stone-600">Total</p>
                    </div>
                    <div>
                      <p className="tabular-nums text-base font-semibold text-amber-700">{activeCount}</p>
                      <p className="text-[11px] text-stone-600">Active</p>
                    </div>
                    <div>
                      <p className="tabular-nums text-base font-semibold text-fpo-green-dark">{completedCount}</p>
                      <p className="text-[11px] text-stone-600">Completed</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="grid gap-4">
          {services.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-sm text-stone-600">
              No services linked to this dealership yet. FPO Admin can link your service category.
            </p>
          ) : (
            services.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-5">
                <div>
                  <p className="font-bold text-stone-900">{bi(s.name_en, s.name_te)}</p>
                  <p className="text-xs text-stone-600">
                    ₹{s.price_inr} / {bi(s.unit_en, s.unit_te)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleService(s)}
                  className="btn-secondary min-h-10 px-4 py-1.5 text-sm"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {s.is_available ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
