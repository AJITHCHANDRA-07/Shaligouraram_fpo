import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { enquirySchema, normalizeIndianPhone } from '../../lib/validation';

export function EnquiryPage() {
  const { lang, t } = useLanguage();
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone?.replace('+91', '') || '');
  const [village, setVillage] = useState(profile?.village || '');
  const [topic, setTopic] = useState('Services & Booking');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setServerError('');

    const parsed = enquirySchema.safeParse({ name, phone, village, topic, message });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const field = String(issue.path[0] || 'form');
        nextErrors[field] = issue.message;
      });
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.from('enquiries').insert({
          farmer_id: user?.id ?? null,
          name: parsed.data.name,
          phone: normalizeIndianPhone(parsed.data.phone),
          village: parsed.data.village || null,
          topic: parsed.data.topic,
          message: parsed.data.message,
        });
        if (error) throw error;
      }
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to submit enquiry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-extrabold text-fpo-green-dark">{t.nav.enquiry}</h1>
        <p className="mt-1 text-sm text-stone-700">
          {lang === 'te'
            ? 'విత్తనాలు, యంత్రాలు, పంట అమ్మకం లేదా సభ్యత్వం గురించి మాకు సందేశం పంపండి.'
            : 'Ask about membership, machinery availability, seeds, produce selling, or storage.'}
        </p>

        {submitted ? (
          <div
            role="status"
            className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center"
          >
            <CheckCircle2 className="mx-auto h-10 w-10 text-fpo-green" aria-hidden="true" />
            <h2 className="mt-3 text-xl font-bold text-fpo-green-dark">
              {lang === 'te' ? 'మీ విచారణ నమోదైంది!' : 'Enquiry Submitted!'}
            </h2>
            <p className="mt-1 text-sm text-stone-700">
              {lang === 'te'
                ? 'మా FPO సిబ్బంది త్వరలోనే మీకు ఫోన్ ద్వారా స్పందిస్తారు.'
                : 'Our FPO staff will review and contact you shortly.'}
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="btn-secondary mt-4"
            >
              {lang === 'te' ? 'మరో విచారణ పంపండి' : 'Send Another Enquiry'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {serverError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">
                {serverError}
              </p>
            )}

            <div>
              <label htmlFor="enq-name" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? 'మీ పేరు *' : 'Full Name *'}
              </label>
              <input
                id="enq-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(errors.name)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
              {errors.name && <p className="mt-1 text-xs font-semibold text-red-700">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="enq-phone" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? 'మొబైల్ నంబర్ *' : 'Mobile Number *'}
              </label>
              <input
                id="enq-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
                required
              />
              {errors.phone && <p className="mt-1 text-xs font-semibold text-red-700">{errors.phone}</p>}
            </div>

            <div>
              <label htmlFor="enq-village" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? 'గ్రామం' : 'Village'}
              </label>
              <input
                id="enq-village"
                name="village"
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
              />
            </div>

            <div>
              <label htmlFor="enq-topic" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? 'విషయం *' : 'Topic *'}
              </label>
              <select
                id="enq-topic"
                name="topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base"
              >
                <option value="Services & Booking">
                  {lang === 'te' ? 'సేవలు & బుకింగ్' : 'Services & Booking'}
                </option>
                <option value="Seeds & Fertilisers">
                  {lang === 'te' ? 'విత్తనాలు & ఎరువులు' : 'Seeds & Fertilisers'}
                </option>
                <option value="Produce Selling">
                  {lang === 'te' ? 'పంట అమ్మకం' : 'Produce Selling'}
                </option>
                <option value="FPO Membership">
                  {lang === 'te' ? 'FPO సభ్యత్వం' : 'FPO Membership'}
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="enq-msg" className="mb-1.5 block text-sm font-bold text-stone-800">
                {lang === 'te' ? 'మీ సందేశం *' : 'Message *'}
              </label>
              <textarea
                id="enq-msg"
                name="message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-invalid={Boolean(errors.message)}
                className="w-full rounded-xl border border-stone-300 p-4 text-base"
                required
              />
              {errors.message && (
                <p className="mt-1 text-xs font-semibold text-red-700">{errors.message}</p>
              )}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              <Send className="h-5 w-5" aria-hidden="true" />
              {submitting ? t.common.loading : t.common.submit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
