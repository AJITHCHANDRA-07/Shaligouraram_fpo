import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../lib/i18n';
import { getInstantAdminDealers, setInstantAdminDealers } from '../../lib/dataApi';
import type { Dealer } from '../../types/database';

interface AdminDealerRow extends Dealer {
  owner_name?: string | null;
  owner_phone?: string | null;
  owner_role?: string | null;
}

export function AdminDealersPage() {
  const { adminPhone, profile } = useAuth();
  const { lang } = useLanguage();
  const [dealers, setDealers] = useState<AdminDealerRow[]>(() =>
    getInstantAdminDealers<AdminDealerRow>()
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const effectiveAdminPhone = adminPhone || profile?.phone || '';

  const load = async () => {
    setError('');
    const { data, error: rpcErr } = await supabase.rpc('admin_get_dealers', {
      p_admin_phone: effectiveAdminPhone,
    });

    if (rpcErr) {
      // Fallback to direct query if authenticated Supabase admin session exists
      const { data: directData, error: directErr } = await supabase
        .from('dealers')
        .select('*')
        .order('is_active', { ascending: true })
        .order('created_at', { ascending: false });
      if (directErr) {
        setError(
          rpcErr.message.includes('admin_get_dealers')
            ? 'Please run supabase/migration_v4_dealer_approvals.sql in Supabase SQL Editor.'
            : rpcErr.message
        );
      } else {
        const rows = (directData as AdminDealerRow[]) || [];
        setDealers(rows);
        setInstantAdminDealers(rows);
      }
    } else if (Array.isArray(data)) {
      const rows = data as AdminDealerRow[];
      setDealers(rows);
      setInstantAdminDealers(rows);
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
  }, [effectiveAdminPhone]);

  const approveDealer = async (d: AdminDealerRow) => {
    setError('');
    setStatusMsg('');
    setBusyId(d.id);
    try {
      const { error: err } = await supabase.rpc('admin_approve_dealer', {
        p_admin_phone: effectiveAdminPhone,
        p_dealer_id: d.id,
      });
      if (err) {
        if (err.message.includes('schema cache') || err.message.includes('admin_approve_dealer')) {
          const { error: directErr } = await supabase
            .from('dealers')
            .update({ is_active: true })
            .eq('id', d.id);
          if (directErr) {
            throw new Error(
              'Please run supabase/migration_v4_dealer_approvals.sql in Supabase SQL Editor first.'
            );
          }
          await supabase.from('profiles').update({ role: 'dealer' }).eq('id', d.owner_id);
        } else {
          throw new Error(err.message);
        }
      }
      setStatusMsg(
        lang === 'te'
          ? `${d.business_name_en} ఆమోదించబడింది. డీలర్ ఇప్పుడు డాష్‌బోర్డ్‌లోకి లాగిన్ చేయవచ్చు.`
          : `${d.business_name_en} approved. Dealer can now log in to the Dealer Dashboard.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve dealer');
    } finally {
      setBusyId(null);
    }
  };

  const rejectDealer = async (d: AdminDealerRow) => {
    setError('');
    setStatusMsg('');
    setBusyId(d.id);
    try {
      const { error: err } = await supabase.rpc('admin_reject_dealer', {
        p_admin_phone: effectiveAdminPhone,
        p_dealer_id: d.id,
      });
      if (err) {
        if (err.message.includes('schema cache') || err.message.includes('admin_reject_dealer')) {
          const { error: directErr } = await supabase.from('dealers').delete().eq('id', d.id);
          if (directErr) {
            throw new Error(
              'Please run supabase/migration_v4_dealer_approvals.sql in Supabase SQL Editor first.'
            );
          }
        } else {
          throw new Error(err.message);
        }
      }
      setStatusMsg(
        lang === 'te'
          ? `${d.business_name_en} అభ్యర్థన తిరస్కరించబడింది.`
          : `${d.business_name_en} request rejected.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject dealer');
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (d: AdminDealerRow) => {
    setError('');
    setStatusMsg('');
    setBusyId(d.id);
    try {
      const { error: err } = await supabase.rpc('admin_toggle_dealer_active', {
        p_admin_phone: effectiveAdminPhone,
        p_dealer_id: d.id,
        p_is_active: !d.is_active,
      });
      if (err) {
        if (err.message.includes('schema cache') || err.message.includes('admin_toggle_dealer_active')) {
          const { error: directErr } = await supabase
            .from('dealers')
            .update({ is_active: !d.is_active })
            .eq('id', d.id);
          if (directErr) {
            throw new Error(
              'Please run supabase/migration_v4_dealer_approvals.sql in Supabase SQL Editor first.'
            );
          }
        } else {
          throw new Error(err.message);
        }
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update dealer');
    } finally {
      setBusyId(null);
    }
  };

  const pendingDealers = dealers.filter((d) => !d.is_active);
  const activeDealers = dealers.filter((d) => d.is_active);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[24px] font-bold text-[#1B1C1A]">
          {lang === 'te' ? 'డీలర్ ఆమోదాలు (Dealer Approvals)' : 'Dealer Approvals'}
        </h1>
        <p className="mt-1 text-sm text-[#3F493F]">
          {lang === 'te'
            ? 'కొత్త డీలర్ అభ్యర్థనలను తనిఖీ చేసి ఆమోదించండి. ఆమోదించిన తర్వాత వారు డీలర్ డాష్‌బోర్డ్‌లోకి లాగిన్ కావచ్చు.'
            : 'Review and approve dealer join requests. Once approved, they can log in to the Dealer Dashboard.'}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3.5 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
      {statusMsg && (
        <p role="status" className="rounded-xl bg-[#E9F4E6] p-3.5 text-sm font-semibold text-[#005F2C]">
          {statusMsg}
        </p>
      )}

      {/* Pending Dealer Requests */}
      <section className="space-y-4 rounded-2xl border border-[#FEA619]/60 bg-[#FFEEDE]/50 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#1B1C1A]">
            <Clock className="h-5 w-5 text-[#855300]" aria-hidden="true" />
            {lang === 'te'
              ? `ఆమోదం కోసం వేచి ఉన్న డీలర్లు (${pendingDealers.length})`
              : `Waiting for Approval (${pendingDealers.length})`}
          </h2>
        </div>

        {pendingDealers.length === 0 ? (
          <p className="rounded-lg bg-white/80 p-4 text-sm text-[#3F493F]">
            {lang === 'te'
              ? 'ప్రస్తుతం ఆమోదం కోసం వేచి ఉన్న డీలర్ అభ్యర్థనలు లేవు.'
              : 'No pending dealer requests right now.'}
          </p>
        ) : (
          <div className="grid gap-3">
            {pendingDealers.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#BECABC]/60 bg-white p-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-bold text-[#1B1C1A]">{d.business_name_en}</p>
                    <span className="rounded-full bg-[#FFEEDE] px-2.5 py-0.5 text-xs font-semibold text-[#855300]">
                      {d.service_category}
                    </span>
                  </div>
                  <p className="text-xs text-[#3F493F]">
                    {lang === 'te' ? 'యజమాని:' : 'Owner:'} {d.owner_name || '—'} •{' '}
                    {lang === 'te' ? 'మొబైల్:' : 'Mobile:'} {d.phone || d.owner_phone || '—'} •{' '}
                    {lang === 'te' ? 'గ్రామం:' : 'Village:'} {d.village}
                  </p>
                </div>

                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button
                    type="button"
                    disabled={busyId === d.id}
                    onClick={() => approveDealer(d)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#167A3E] px-4 text-xs font-semibold text-white hover:bg-[#005F2C] disabled:opacity-50 sm:flex-initial"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {lang === 'te' ? 'ఆమోదించండి' : 'Approve & Activate'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === d.id}
                    onClick={() => rejectDealer(d)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 sm:flex-initial"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    {lang === 'te' ? 'తిరస్కరించండి' : 'Reject'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Approved Active Dealers */}
      <section className="space-y-4 rounded-2xl border border-[#BECABC]/60 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#1B1C1A]">
          <ShieldCheck className="h-5 w-5 text-[#167A3E]" aria-hidden="true" />
          {lang === 'te'
            ? `ఆమోదించబడిన డీలర్లు (${activeDealers.length})`
            : `Approved Dealers (${activeDealers.length})`}
        </h2>

        {activeDealers.length === 0 ? (
          <p className="text-sm text-[#3F493F]">
            {lang === 'te' ? 'ఇంకా ఆమోదించబడిన డీలర్లు లేరు.' : 'No approved dealers yet.'}
          </p>
        ) : (
          <div className="grid gap-3">
            {activeDealers.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#BECABC]/50 bg-[#FAF9F5] p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-bold text-[#1B1C1A]">{d.business_name_en}</p>
                    <span className="rounded-full bg-[#E9F4E6] px-2.5 py-0.5 text-xs font-semibold text-[#005F2C]">
                      {lang === 'te' ? 'యాక్టివ్' : 'Active'}
                    </span>
                    <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                      {d.service_category}
                    </span>
                  </div>
                  <p className="text-xs text-[#3F493F]">
                    {lang === 'te' ? 'యజమాని:' : 'Owner:'} {d.owner_name || '—'} •{' '}
                    {lang === 'te' ? 'మొబైల్:' : 'Mobile:'} {d.phone || d.owner_phone || '—'} •{' '}
                    {lang === 'te' ? 'గ్రామం:' : 'Village:'} {d.village}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyId === d.id}
                  onClick={() => toggleActive(d)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#BECABC] bg-white px-4 text-xs font-semibold text-[#1B1C1A] hover:bg-[#F4F4F0] disabled:opacity-50 sm:w-auto"
                >
                  {lang === 'te' ? 'నిలిపివేయండి' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
