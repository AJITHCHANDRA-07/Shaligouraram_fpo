import { useEffect, useState } from 'react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Booking } from '../../types/database';

export function MyBookingsPage() {
  const { lang, bi, t } = useLanguage();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('bookings')
      .select('*, services(name_en, name_te), service_slots(slot_date, label_en, label_te)')
      .eq('farmer_id', user.id)
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setBookings((data as Booking[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadBookings();
    if (!user) return;
    const channel = supabase
      .channel(`farmer-bookings-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `farmer_id=eq.${user.id}` },
        () => loadBookings()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const handleCancel = async (bookingId: string) => {
    setError('');
    const { error: err } = await supabase.rpc('cancel_booking', { p_booking_id: bookingId });
    if (err) setError(err.message);
    else loadBookings();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-fpo-green-dark">{t.farmerNav.bookings}</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {loading ? (
        <p className="text-stone-600">{t.common.loading}</p>
      ) : bookings.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-stone-600">
          {lang === 'te' ? 'మీరు ఇంకా ఏ సేవను బుక్ చేయలేదు.' : 'You have no bookings yet.'}
        </p>
      ) : (
        <div className="grid gap-4">
          {bookings.map((b) => (
            <article key={b.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm font-extrabold text-fpo-soil">
                  {b.booking_code}
                </span>
                <StatusBadge status={b.status} />
              </div>

              <h2 className="mt-2 text-lg font-bold text-stone-900">
                {b.services ? bi(b.services.name_en, b.services.name_te) : ''}
              </h2>
              <p className="text-sm text-stone-700">
                {b.service_slots?.slot_date} •{' '}
                {b.service_slots ? bi(b.service_slots.label_en, b.service_slots.label_te) : ''} •{' '}
                {lang === 'te' ? 'పరిమాణం:' : 'Qty:'} {b.quantity} • ₹{b.estimated_total}
              </p>

              {b.status === 'Rejected' && b.rejection_reason && (
                <p className="mt-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
                  {lang === 'te' ? 'కారణం:' : 'Reason:'} {b.rejection_reason}
                </p>
              )}

              {(b.status === 'Requested' || b.status === 'Approved') && (
                <button
                  type="button"
                  onClick={() => handleCancel(b.id)}
                  className="btn-secondary mt-4 min-h-10 px-4 py-2 text-sm text-red-700 border-red-300 hover:bg-red-50"
                >
                  {t.common.cancel}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
