import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarCheck, ClipboardList, MessageSquare } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Booking, Notice } from '../../types/database';

export function DashboardPage() {
  const { lang, bi, t } = useLanguage();
  const { user, profile } = useAuth();
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('bookings')
      .select('*, services(name_en, name_te), service_slots(slot_date, label_en, label_te)')
      .eq('farmer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setRecentBookings(data as Booking[]);
      });

    supabase
      .from('notices')
      .select('*')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setNotices(data as Notice[]);
      });
  }, [user]);

  return (
    <div className="space-y-4 md:space-y-6">
      <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm md:rounded-3xl md:p-6">
        <h1 className="break-words text-xl font-extrabold text-fpo-green-dark md:text-3xl">
          {lang === 'te' ? 'నమస్కారం' : 'Welcome'}, {profile?.full_name || profile?.phone || 'Farmer'}
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          {profile?.village
            ? `${profile.village}, ${profile.mandal || 'Shaligouraram'}`
            : lang === 'te'
            ? 'మీ ప్రొఫైల్‌లో గ్రామం మరియు పంట వివరాలు అప్‌డేట్ చేయండి.'
            : 'Update your village and crop details in your profile.'}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Link to="/farmer/book" className="btn-primary">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            {t.farmerNav.book}
          </Link>
          <Link to="/farmer/bookings" className="btn-secondary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
            {t.farmerNav.bookings}
          </Link>
          <Link to="/enquiry" className="btn-harvest">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
            {t.nav.enquiry}
          </Link>
        </div>
      </section>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-4 md:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">{t.farmerNav.bookings}</h2>
            <Link to="/farmer/bookings" className="text-sm font-bold text-fpo-green underline">
              {lang === 'te' ? 'అన్నీ చూడండి' : 'View all'}
            </Link>
          </div>
          {recentBookings.length === 0 ? (
            <p className="mt-4 text-sm text-stone-600">
              {lang === 'te' ? 'ఇంకా బుకింగ్స్ లేవు.' : 'No bookings yet.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recentBookings.map((b) => (
                <li key={b.id} className="rounded-xl bg-fpo-cream p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-fpo-soil">{b.booking_code}</span>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-1 font-bold text-stone-900">
                    {b.services ? bi(b.services.name_en, b.services.name_te) : ''}
                  </p>
                  <p className="text-xs text-stone-600">
                    {b.service_slots?.slot_date} •{' '}
                    {b.service_slots ? bi(b.service_slots.label_en, b.service_slots.label_te) : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-4 md:p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
              <Bell className="h-5 w-5 text-fpo-harvest-dark" aria-hidden="true" />
              {t.farmerNav.notices}
            </h2>
            <Link to="/farmer/notices" className="text-sm font-bold text-fpo-green underline">
              {lang === 'te' ? 'అన్నీ చూడండి' : 'View all'}
            </Link>
          </div>
          {notices.length === 0 ? (
            <p className="mt-4 text-sm text-stone-600">
              {lang === 'te' ? 'ప్రస్తుతం ప్రకటనలు లేవు.' : 'No notices available.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {notices.map((n) => (
                <li key={n.id} className="rounded-xl bg-fpo-cream p-3.5">
                  <p className="font-bold text-stone-900">{bi(n.title_en, n.title_te)}</p>
                  <p className="mt-1 text-xs text-stone-700">{bi(n.body_en, n.body_te)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
