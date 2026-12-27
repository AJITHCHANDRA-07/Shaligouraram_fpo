import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../types/database';

export function AdminFarmersPage() {
  const [farmers, setFarmers] = useState<Profile[]>([]);

  const load = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setFarmers(data as Profile[]);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (f: Profile) => {
    await supabase.from('profiles').update({ is_active: !f.is_active }).eq('id', f.id);
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-stone-900">Manage Farmer Members</h1>
      <div className="grid gap-3">
        {farmers.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div>
              <p className="font-bold text-stone-900">
                {f.full_name || 'Unnamed Farmer'}{' '}
                <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold uppercase text-stone-700">
                  {f.role}
                </span>
              </p>
              <p className="text-xs text-stone-600">
                {f.phone} • {f.village || 'Village not set'} • {f.land_acres ?? 0} acres
              </p>
            </div>
            {f.role !== 'admin' && (
              <button
                type="button"
                onClick={() => toggleActive(f)}
                className="btn-secondary min-h-10 px-4 py-1.5 text-xs"
              >
                {f.is_active ? 'Deactivate' : 'Activate'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
