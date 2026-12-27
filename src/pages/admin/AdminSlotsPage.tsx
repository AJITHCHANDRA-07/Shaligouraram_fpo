import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import type { Service, ServiceSlot } from '../../types/database';

export function AdminSlotsPage() {
  const { bi } = useLanguage();
  const [services, setServices] = useState<Service[]>([]);
  const [slots, setSlots] = useState<ServiceSlot[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [timeWindow, setTimeWindow] = useState<'morning' | 'afternoon' | 'full_day'>('morning');
  const [maxCapacity, setMaxCapacity] = useState(1);
  const [error, setError] = useState('');

  const load = async () => {
    const { data: svc } = await supabase.from('services').select('*').order('sort_order');
    if (svc && svc.length > 0) {
      setServices(svc as Service[]);
      if (!serviceId) setServiceId((svc[0] as Service).id);
    }
    const { data: sl } = await supabase
      .from('service_slots')
      .select('*')
      .order('slot_date', { ascending: true })
      .limit(40);
    if (sl) setSlots(sl as ServiceSlot[]);
  };

  useEffect(() => {
    load();
  }, []);

  const addSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const labels = {
      morning: { en: 'Morning (7:00 AM - 12:00 PM)', te: 'ఉదయం (7:00 - 12:00)' },
      afternoon: { en: 'Afternoon (2:00 PM - 6:00 PM)', te: 'మధ్యాహ్నం (2:00 - 6:00)' },
      full_day: { en: 'Full Day (8:00 AM - 6:00 PM)', te: 'పూర్తి రోజు (8:00 - 6:00)' },
    }[timeWindow];

    const { error: err } = await supabase.from('service_slots').insert({
      service_id: serviceId,
      slot_date: slotDate,
      time_window: timeWindow,
      label_en: labels.en,
      label_te: labels.te,
      max_capacity: maxCapacity,
    });
    if (err) setError(err.message);
    else load();
  };

  const toggleBlock = async (slot: ServiceSlot) => {
    await supabase.from('service_slots').update({ is_blocked: !slot.is_blocked }).eq('id', slot.id);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-stone-900">Manage Service Slots</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={addSlot} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-5">
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm sm:col-span-2"
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>{bi(s.name_en, s.name_te)}</option>
          ))}
        </select>
        <input
          type="date"
          value={slotDate}
          onChange={(e) => setSlotDate(e.target.value)}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
          required
        />
        <select
          value={timeWindow}
          onChange={(e) => setTimeWindow(e.target.value as 'morning' | 'afternoon' | 'full_day')}
          className="min-h-11 rounded-xl border border-stone-300 px-3 text-sm"
        >
          <option value="morning">Morning</option>
          <option value="afternoon">Afternoon</option>
          <option value="full_day">Full Day</option>
        </select>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={50}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(Number(e.target.value) || 1)}
            className="min-h-11 w-16 rounded-xl border border-stone-300 px-2 text-sm"
          />
          <button type="submit" className="btn-primary min-h-11 flex-1 px-3 py-2 text-sm">
            Add Slot
          </button>
        </div>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {slots.map((slot) => (
          <div key={slot.id} className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4">
            <div>
              <p className="font-bold text-stone-900">{slot.slot_date}</p>
              <p className="text-xs text-stone-600">{bi(slot.label_en, slot.label_te)}</p>
              <p className="mt-1 text-xs font-bold text-fpo-soil">
                Booked: {slot.booked_count} / {slot.max_capacity}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleBlock(slot)}
              className="btn-secondary min-h-10 px-3 py-1.5 text-xs"
            >
              {slot.is_blocked ? 'Unblock' : 'Block'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
