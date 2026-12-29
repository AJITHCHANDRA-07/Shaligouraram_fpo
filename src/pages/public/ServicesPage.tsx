import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquarePlus } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { clearServicesCache, fetchServices } from '../../lib/dataApi';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { PLACEHOLDER_SERVICES } from '../../data/placeholders';
import { ServiceCard } from '../../components/ui/ServiceCard';
import type { Service, ServiceCategory } from '../../types/database';

export function ServicesPage() {
  const { lang, t } = useLanguage();
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') as ServiceCategory | null;

  const [services, setServices] = useState<Service[]>(PLACEHOLDER_SERVICES);

  useEffect(() => {
    fetchServices().then(setServices);
    if (!isSupabaseConfigured) return;
    const ch = supabase
      .channel('public-live-services')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => {
        clearServicesCache();
        void fetchServices().then(setServices);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, []);

  const filtered = services.filter((s) => {
    if (slug) return s.slug === slug;
    if (categoryParam) return s.category === categoryParam;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {(slug || categoryParam) && (
            <Link
              to="/services"
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-fpo-green hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {lang === 'te' ? 'అన్ని సేవలకు వెళ్ళండి' : 'Back to all services'}
            </Link>
          )}
          <h1 className="text-3xl font-extrabold text-fpo-green-dark">{t.nav.services}</h1>
          <p className="mt-1 text-base text-stone-700">
            {lang === 'te'
              ? 'ప్రతి సేవ ధర, డీలర్ వివరాలు, QR కోడ్ మరియు బుకింగ్ బటన్ క్రింద చూడండి.'
              : 'View service rates, verified dealer details, QR code, and book directly.'}
          </p>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-extrabold text-stone-900">
            {lang === 'te'
              ? 'ఈ సేవకు డీలర్ ఇంకా యాక్టివేట్ చేయబడలేదు'
              : 'No Active Dealer for This Service Yet'}
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            {lang === 'te'
              ? 'ఈ సేవ త్వరలో ప్రారంభమవుతుంది. మీకు అవసరమైతే FPO కు విచారణ పంపండి.'
              : 'This category activates as soon as a verified dealer team enables it. Send an enquiry to request priority activation.'}
          </p>
          <Link to="/enquiry" className="btn-harvest mt-5">
            <MessageSquarePlus className="h-5 w-5" aria-hidden="true" />
            {t.hero.ctaEnquiry}
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      )}
    </div>
  );
}
