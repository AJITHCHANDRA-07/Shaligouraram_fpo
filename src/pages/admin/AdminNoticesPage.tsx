import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Notice } from '../../types/database';

export function AdminNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [titleEn, setTitleEn] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyTe, setBodyTe] = useState('');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');

  const load = async () => {
    const { data } = await supabase
      .from('notices')
      .select('*')
      .order('published_at', { ascending: false });
    if (data) setNotices(data as Notice[]);
  };

  useEffect(() => {
    load();
  }, []);

  const createNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    await supabase.from('notices').insert({
      title_en: titleEn,
      title_te: titleTe || titleEn,
      body_en: bodyEn,
      body_te: bodyTe || bodyEn,
      priority,
      is_published: true,
    });
    setTitleEn('');
    setTitleTe('');
    setBodyEn('');
    setBodyTe('');
    load();
  };

  const togglePublish = async (n: Notice) => {
    await supabase.from('notices').update({ is_published: !n.is_published }).eq('id', n.id);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-stone-900">Manage Notices</h1>

      <form onSubmit={createNotice} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            placeholder="Title (English) *"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
            required
          />
          <input
            type="text"
            placeholder="Title (Telugu)"
            value={titleTe}
            onChange={(e) => setTitleTe(e.target.value)}
            className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <textarea
            rows={2}
            placeholder="Message (English) *"
            value={bodyEn}
            onChange={(e) => setBodyEn(e.target.value)}
            className="rounded-xl border border-stone-300 p-3 text-sm"
            required
          />
          <textarea
            rows={2}
            placeholder="Message (Telugu)"
            value={bodyTe}
            onChange={(e) => setBodyTe(e.target.value)}
            className="rounded-xl border border-stone-300 p-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'normal' | 'urgent')}
            className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
          >
            <option value="normal">Normal</option>
            <option value="urgent">Urgent</option>
          </select>
          <button type="submit" className="btn-primary min-h-11 px-5 py-2 text-sm">
            Publish Notice
          </button>
        </div>
      </form>

      <div className="grid gap-3">
        {notices.map((n) => (
          <div key={n.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div>
              <p className="font-bold text-stone-900">{n.title_en}</p>
              <p className="text-xs text-stone-600">{n.body_en}</p>
            </div>
            <button
              type="button"
              onClick={() => togglePublish(n)}
              className="btn-secondary min-h-10 px-4 py-1.5 text-xs"
            >
              {n.is_published ? 'Unpublish' : 'Publish'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
