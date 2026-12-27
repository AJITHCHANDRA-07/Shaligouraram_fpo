import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Enquiry } from '../../types/database';

export function MyEnquiriesPage() {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const [items, setItems] = useState<Enquiry[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('enquiries')
      .select('*')
      .eq('farmer_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setItems(data as Enquiry[]);
      });
  }, [user]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-fpo-green-dark">{t.farmerNav.enquiries}</h1>
        <Link to="/enquiry" className="btn-primary min-h-10 px-4 py-2 text-sm">
          {t.hero.ctaEnquiry}
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-stone-600">
          {lang === 'te' ? 'మీ విచారణలు ఇంకా లేవు.' : 'No enquiries submitted while logged in yet.'}
        </p>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-900">{item.topic}</span>
                <StatusBadge status={item.status} />
              </div>
              <p className="mt-2 text-sm text-stone-700">{item.message}</p>
              {item.admin_reply && (
                <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
                  <strong>{lang === 'te' ? 'FPO సమాధానం:' : 'Staff Reply:'}</strong> {item.admin_reply}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
