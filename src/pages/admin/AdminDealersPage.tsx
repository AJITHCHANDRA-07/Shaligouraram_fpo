import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Dealer, Profile, ServiceCategory } from '../../types/database';

export function AdminDealersPage() {
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [ownerId, setOwnerId] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('drone');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('Shaligouraram');
  const [error, setError] = useState('');

  const load = async () => {
    const { data: dData } = await supabase
      .from('dealers')
      .select('*')
      .order('created_at', { ascending: false });
    if (dData) setDealers(dData as Dealer[]);

    const { data: pData } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (pData) {
      setProfiles(pData as Profile[]);
      if (!ownerId && pData[0]) setOwnerId((pData[0] as Profile).id);
    }
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel('admin-live-dealers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dealers' }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const createDealer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { error: err } = await supabase.from('dealers').insert({
      owner_id: ownerId,
      business_name_en: nameEn,
      business_name_te: nameTe || nameEn,
      service_category: category,
      phone,
      village,
      is_active: true,
    });
    if (err) {
      setError(err.message);
      return;
    }
    await supabase.from('profiles').update({ role: 'dealer' }).eq('id', ownerId);
    setNameEn('');
    setNameTe('');
    setPhone('');
    load();
  };

  const approveDealer = async (d: Dealer) => {
    await supabase.from('dealers').update({ is_active: true }).eq('id', d.id);
    await supabase.from('profiles').update({ role: 'dealer' }).eq('id', d.owner_id);
    load();
  };

  const rejectDealer = async (d: Dealer) => {
    await supabase.from('dealers').delete().eq('id', d.id);
    load();
  };

  const toggleActive = async (d: Dealer) => {
    await supabase.from('dealers').update({ is_active: !d.is_active }).eq('id', d.id);
    load();
  };

  const pendingDealers = dealers.filter((d) => !d.is_active);
  const activeDealers = dealers.filter((d) => d.is_active);
  const ownerOf = (id: string) => profiles.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-stone-900">Manage Service Dealers</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {/* Pending Dealer Requests */}
      <section className="space-y-3 rounded-2xl border border-amber-200 bg-fpo-harvest-light/50 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
          <Clock className="h-5 w-5 text-fpo-harvest-dark" aria-hidden="true" />
          Pending Dealer Requests ({pendingDealers.length})
        </h2>
        {pendingDealers.length === 0 ? (
          <p className="text-sm text-stone-600">No pending dealer requests right now.</p>
        ) : (
          <div className="grid gap-3">
            {pendingDealers.map((d) => {
              const owner = ownerOf(d.owner_id);
              return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm"
                >
                  <div>
                    <p className="font-bold text-stone-900">
                      {d.business_name_en}{' '}
                      <span className="ml-2 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        {d.service_category}
                      </span>
                    </p>
                    <p className="text-xs text-stone-700">
                      Owner: {owner?.full_name || 'Not set'} • Mobile: {d.phone} • Village: {d.village}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => approveDealer(d)}
                      className="btn-primary min-h-10 px-4 py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve & Activate
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectDealer(d)}
                      className="btn-secondary min-h-10 border-red-300 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Direct Add Dealer by Admin */}
      <form onSubmit={createDealer} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-3">
        <select
          value={ownerId}
          onChange={(e) => setOwnerId(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name || p.phone} ({p.role})
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Dealer Business Name (EN) *"
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
          required
        />
        <input
          type="text"
          placeholder="Dealer Name (Telugu)"
          value={nameTe}
          onChange={(e) => setNameTe(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ServiceCategory)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
        >
          <option value="machinery">Tractor & Machinery</option>
          <option value="drone">Agri-Drone Spray</option>
          <option value="sprayer_drip">Drip & Sprayers</option>
          <option value="inputs">Seeds & Fertilisers</option>
          <option value="soil_testing">Soil Testing</option>
          <option value="crop_advice">Crop Advice</option>
          <option value="produce_selling">Produce Selling</option>
          <option value="transport_storage">Transport & Storage</option>
        </select>
        <input
          type="tel"
          placeholder="Dealer Phone *"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
          required
        />
        <input
          type="text"
          placeholder="Village"
          value={village}
          onChange={(e) => setVillage(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
        />
        <button type="submit" className="btn-primary min-h-11 text-sm sm:col-span-3">
          Activate New Dealer
        </button>
      </form>

      {/* Active Dealers */}
      <div className="grid gap-3">
        <h2 className="text-lg font-extrabold text-stone-900">Active Dealers ({activeDealers.length})</h2>
        {activeDealers.map((d) => (
          <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div>
              <p className="font-bold text-stone-900">
                {d.business_name_en}{' '}
                <span className="ml-2 rounded-full bg-fpo-green-light px-2.5 py-0.5 text-xs font-bold text-fpo-green-dark">
                  {d.service_category}
                </span>
              </p>
              <p className="text-xs text-stone-600">{d.phone} • {d.village}</p>
            </div>
            <button
              type="button"
              onClick={() => toggleActive(d)}
              className="btn-secondary min-h-10 px-4 py-1.5 text-xs"
            >
              Deactivate
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
