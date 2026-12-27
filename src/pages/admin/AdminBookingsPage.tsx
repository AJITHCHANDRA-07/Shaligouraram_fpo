import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Booking, BookingStatus } from '../../types/database';

export function AdminBookingsPage() {
  const { lang, bi } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = async () => {
    const { data, error: err } = await supabase
      .from('bookings')
      .select(
        '*, services(name_en, name_te), service_slots(slot_date, label_en, label_te), profiles!bookings_farmer_id_fkey(full_name, phone, village)'
      )
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setBookings((data as Booking[]) || []);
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

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-stone-900">
        {lang === 'te' ? 'బుకింగ్ నిర్వహణ' : 'Manage Bookings'}
      </h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {bookings.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-stone-600">No bookings found.</p>
      ) : (
        <div className="grid gap-4">
          {bookings.map((b) => (
            <article key={b.id} className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-extrabold text-fpo-soil">{b.booking_code}</span>
                  <span className="ml-3 text-sm font-bold text-stone-900">
                    {b.profiles?.full_name || 'Farmer'} ({b.profiles?.phone})
                  </span>
                </div>
                <StatusBadge status={b.status} />
              </div>

              <p className="mt-2 text-sm font-semibold text-stone-800">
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
