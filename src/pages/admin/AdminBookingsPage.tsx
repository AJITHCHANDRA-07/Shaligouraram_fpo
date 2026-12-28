import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Booking, BookingStatus, Service } from '../../types/database';

export function AdminBookingsPage() {
  const { lang, bi } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('all');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = async () => {
    const [bRes, sRes] = await Promise.all([
      supabase
        .from('bookings')
        .select(
          '*, services(name_en, name_te), service_slots(slot_date, label_en, label_te), profiles!bookings_farmer_id_fkey(full_name, phone, village)'
        )
        .order('created_at', { ascending: false }),
      supabase.from('services').select('*').order('sort_order'),
    ]);

    if (bRes.error) setError(bRes.error.message);
    else setBookings((bRes.data as Booking[]) || []);
    if (sRes.data) setServices(sRes.data as Service[]);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel('admin-live-bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const updateStatus = async (id: string, status: BookingStatus) => {
    setError('');
    const reason = rejectReasons[id] || '';
    const { error: err } = await supabase.rpc('admin_update_booking_status', {
      p_booking_id: id,
      p_status: status,
      p_rejection_reason: status === 'Rejected' ? reason : null,
    });
    if (err) setError(err.message);
    else load();
  };

  const todayIso = new Date().toISOString().split('T')[0];

  const statsFor = (svcId: string) => {
    const list = svcId === 'all' ? bookings : bookings.filter((b) => b.service_id === svcId);
    const active = list.filter((b) => b.status === 'Requested' || b.status === 'Approved').length;
    const completedToday = list.filter(
      (b) => b.status === 'Completed' && b.updated_at?.startsWith(todayIso)
    ).length;
    return { active, completedToday, total: list.length };
  };

  const visibleBookings =
    selectedServiceId === 'all'
      ? bookings
      : bookings.filter((b) => b.service_id === selectedServiceId);

  const selectedStats = statsFor(selectedServiceId);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-stone-900">
        {lang === 'te' ? 'బుకింగ్ & సేవా గణాంకాలు' : 'Bookings & Live Service Stats'}
      </h1>

      {/* Clickable Service Stats Cards (Drone, Tractor, etc.) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSelectedServiceId('all')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            selectedServiceId === 'all'
              ? 'border-fpo-green bg-fpo-green-light/70'
              : 'border-stone-200 bg-white hover:bg-stone-50'
          }`}
        >
          <p className="text-sm font-semibold text-stone-900">All Services</p>
          <div className="mt-2 flex items-baseline gap-4 text-xs">
            <span className="tabular-nums font-semibold text-amber-800">
              Active: {statsFor('all').active}
            </span>
            <span className="tabular-nums font-semibold text-fpo-green-dark">
              Completed Today: {statsFor('all').completedToday}
            </span>
          </div>
        </button>

        {services.map((s) => {
          const st = statsFor(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedServiceId(s.id)}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                selectedServiceId === s.id
                  ? 'border-fpo-green bg-fpo-green-light/70'
                  : 'border-stone-200 bg-white hover:bg-stone-50'
              }`}
            >
              <p className="text-sm font-semibold text-stone-900">{bi(s.name_en, s.name_te)}</p>
              <div className="mt-2 flex items-baseline gap-4 text-xs">
                <span className="tabular-nums font-semibold text-amber-800">Active: {st.active}</span>
                <span className="tabular-nums font-semibold text-fpo-green-dark">
                  Completed Today: {st.completedToday}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Service Summary Strip */}
      <div className="grid grid-cols-3 gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-center">
        <div>
          <p className="tabular-nums text-2xl font-semibold text-amber-700">{selectedStats.active}</p>
          <p className="text-xs text-stone-600">Currently Active</p>
        </div>
        <div>
          <p className="tabular-nums text-2xl font-semibold text-fpo-green-dark">
            {selectedStats.completedToday}
          </p>
          <p className="text-xs text-stone-600">Completed Today</p>
        </div>
        <div>
          <p className="tabular-nums text-2xl font-semibold text-stone-900">{selectedStats.total}</p>
          <p className="text-xs text-stone-600">Total Bookings</p>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {visibleBookings.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-stone-600">No bookings found for this selection.</p>
      ) : (
        <div className="grid gap-4">
          {visibleBookings.map((b) => (
            <article key={b.id} className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-semibold text-fpo-soil">{b.booking_code}</span>
                  <span className="ml-3 text-sm font-semibold text-stone-900">
                    {b.profiles?.full_name || 'Farmer'} ({b.farmer_phone || b.profiles?.phone})
                  </span>
                  {b.village && <span className="ml-2 text-xs text-stone-600">• {b.village}</span>}
                  {b.land_acres && (
                    <span className="ml-2 text-xs text-stone-600">• {b.land_acres} acres</span>
                  )}
                </div>
                <StatusBadge status={b.status} />
              </div>

              <p className="mt-2 text-sm font-medium text-stone-800">
                {b.services ? bi(b.services.name_en, b.services.name_te) : ''} •{' '}
                {b.service_slots?.slot_date} • Qty: {b.quantity}
              </p>

              {(b.status === 'Requested' || b.status === 'Approved') && (
                <div className="mt-4 flex flex-col gap-2 border-t border-stone-100 pt-3 sm:flex-row sm:items-center">
                  {b.status === 'Requested' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, 'Approved')}
                      className="btn-primary min-h-10 px-4 py-2 text-sm"
                    >
                      Approve
                    </button>
                  )}
                  {b.status === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, 'Completed')}
                      className="btn-primary min-h-10 px-4 py-2 text-sm"
                    >
                      Mark Completed
                    </button>
                  )}
                  <input
                    type="text"
                    placeholder="Rejection reason (required to reject)"
                    value={rejectReasons[b.id] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [b.id]: e.target.value }))
                    }
                    className="min-h-10 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => updateStatus(b.id, 'Rejected')}
                    className="btn-secondary min-h-10 border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50"
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
