import { useEffect, useState } from 'react';
import { useLanguage } from '../../lib/i18n';
import { fetchNotices } from '../../lib/dataApi';
import type { Notice } from '../../types/database';

export function NoticesPage() {
  const { lang, bi, t } = useLanguage();
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => {
    fetchNotices().then(setNotices);
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-fpo-green-dark">{t.farmerNav.notices}</h1>
      <div className="grid gap-4">
        {notices.map((n) => (
          <article key={n.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                  n.priority === 'urgent'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {n.priority === 'urgent'
                  ? lang === 'te'
                    ? 'అత్యవసరం'
                    : 'Urgent'
                  : lang === 'te'
                  ? 'సమాచారం'
                  : 'Notice'}
              </span>
              <span className="text-xs text-stone-500">
                {new Date(n.published_at).toLocaleDateString()}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-stone-900">{bi(n.title_en, n.title_te)}</h2>
            <p className="mt-1 text-sm text-stone-700">{bi(n.body_en, n.body_te)}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
