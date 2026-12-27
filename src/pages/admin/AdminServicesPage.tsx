import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import type { Service } from '../../types/database';

export function AdminServicesPage() {
  const { lang, bi } = useLanguage();
  const [services, setServices] = useState<Service[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    const { data } = await supabase.from('services').select('*').order('sort_order');
    if (data) {
      const list = data as Service[];
      setServices(list);
      const map: Record<string, string> = {};
      list.forEach((s) => {
        map[s.id] = String(s.price_inr);
      });
      setPrices(map);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveService = async (s: Service, toggleAvail?: boolean) => {
    setMsg('');
    const nextPrice = Number(prices[s.id] ?? s.price_inr);
    const { error } = await supabase
      .from('services')
      .update({
        price_inr: Number.isFinite(nextPrice) && nextPrice >= 0 ? nextPrice : s.price_inr,
        is_available: toggleAvail ? !s.is_available : s.is_available,
        is_placeholder: false,
      })
      .eq('id', s.id);
    if (!error) {
      setMsg('Service updated.');
      load();
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-stone-900">
        {lang === 'te' ? 'సేవల నిర్వహణ' : 'Manage Services'}
      </h1>
      {msg && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</p>}

      <div className="grid gap-4">
        {services.map((s) => (
          <div key={s.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-stone-900">{bi(s.name_en, s.name_te)}</h2>
              <p className="text-xs text-stone-600">{bi(s.unit_en, s.unit_te)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-bold text-stone-700">
                ₹
                <input
                  type="number"
                  min={0}
                  value={prices[s.id] ?? ''}
                  onChange={(e) => setPrices((p) => ({ ...p, [s.id]: e.target.value }))}
                  className="ml-1 min-h-10 w-24 rounded-xl border border-stone-300 px-3 text-sm"
                />
              </label>
              <button type="button" onClick={() => saveService(s)} className="btn-primary min-h-10 px-4 py-2 text-sm">
                Save Price
              </button>
              <button
                type="button"
                onClick={() => saveService(s, true)}
                className="btn-secondary min-h-10 px-4 py-2 text-sm"
              >
                {s.is_available ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
