import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Enquiry, EnquiryStatus } from '../../types/database';

export function AdminEnquiriesPage() {
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const load = async () => {
    const { data } = await supabase
      .from('enquiries')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setEnquiries(data as Enquiry[]);
  };

  useEffect(() => {
    load();
  }, []);

  const saveEnquiry = async (id: string, status: EnquiryStatus) => {
    await supabase
      .from('enquiries')
      .update({ status, admin_reply: replies[id] ?? null })
      .eq('id', id);
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-stone-900">Manage Enquiries</h1>
      <div className="grid gap-4">
        {enquiries.map((e) => (
          <div key={e.id} className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-stone-900">
                {e.name} ({e.phone}) — {e.topic}
              </p>
              <StatusBadge status={e.status} />
            </div>
            <p className="mt-2 text-sm text-stone-700">{e.message}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Staff reply..."
                defaultValue={e.admin_reply || ''}
                onChange={(ev) => setReplies((r) => ({ ...r, [e.id]: ev.target.value }))}
                className="min-h-10 flex-1 rounded-xl border border-stone-300 px-3 text-sm"
              />
              <button
                type="button"
                onClick={() => saveEnquiry(e.id, 'In Progress')}
                className="btn-secondary min-h-10 px-3 py-1.5 text-xs"
              >
                In Progress
              </button>
              <button
                type="button"
                onClick={() => saveEnquiry(e.id, 'Resolved')}
                className="btn-primary min-h-10 px-3 py-1.5 text-xs"
              >
                Mark Resolved
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
