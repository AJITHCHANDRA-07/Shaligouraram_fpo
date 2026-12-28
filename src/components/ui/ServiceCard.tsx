import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarCheck,
  Droplets,
  FileText,
  FlaskConical,
  Plane,
  QrCode,
  Sprout,
  Tractor,
  Truck,
  Wheat,
} from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import type { Service, ServiceCategory } from '../../types/database';
import { ServiceQrModal } from './ServiceQrModal';

export const CATEGORY_ICONS: Record<ServiceCategory, typeof Tractor> = {
  machinery: Tractor,
  drone: Plane,
  sprayer_drip: Droplets,
  inputs: Sprout,
  soil_testing: FlaskConical,
  crop_advice: FileText,
  produce_selling: Wheat,
  transport_storage: Truck,
};

export const CATEGORY_IMAGES: Record<ServiceCategory, string> = {
  machinery: '/images/tractor-field.jpg',
  drone: '/images/agri-drone.jpg',
  sprayer_drip: '/images/paddy-field-hero.jpg',
  inputs: '/images/paddy-grain-closeup.jpg',
  soil_testing: '/images/soil-testing.jpg',
  crop_advice: '/images/farmers-gathering.jpg',
  produce_selling: '/images/paddy-grain-closeup.jpg',
  transport_storage: '/images/farmers-gathering.jpg',
};

export function ServiceCard({ service }: { service: Service }) {
  const { lang, bi, t } = useLanguage();
  const [showQr, setShowQr] = useState(false);
  const Icon = CATEGORY_ICONS[service.category] || Sprout;
  const imageSrc = service.image_url || CATEGORY_IMAGES[service.category] || '/images/paddy-field-hero.jpg';
  const docs = bi(service.required_docs_en.join('|'), service.required_docs_te.join('|'))
    .split('|')
    .filter(Boolean);

  return (
    <>
      <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-colors duration-150 hover:border-stone-300">
        <div>
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-100">
            <img
              src={imageSrc}
              alt={bi(service.name_en, service.name_te)}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200/80 bg-white/95 text-stone-800 backdrop-blur">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => setShowQr(true)}
                title={lang === 'te' ? 'QR కోడ్ చూడండి' : 'Show Service QR Code'}
                aria-label={`QR code for ${service.name_en}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200/80 bg-white/95 text-stone-800 backdrop-blur transition-colors hover:bg-stone-100"
              >
                <QrCode className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  service.is_available ? 'text-fpo-green-dark' : 'text-stone-500'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    service.is_available ? 'bg-fpo-green' : 'bg-stone-400'
                  }`}
                  aria-hidden="true"
                />
                {service.is_available ? t.common.available : t.common.unavailable}
              </span>
              {service.dealers && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600">
                  <BadgeCheck className="h-3.5 w-3.5 text-fpo-green" strokeWidth={1.75} aria-hidden="true" />
                  {bi(service.dealers.business_name_en, service.dealers.business_name_te)}
                </span>
              )}
            </div>

            <h3 className="mt-2 text-lg font-semibold tracking-tight text-stone-900">
              <Link to={`/services/${service.slug}`} className="hover:text-fpo-green">
                {bi(service.name_en, service.name_te)}
              </Link>
            </h3>

            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              {bi(service.description_en, service.description_te)}
            </p>

            <div className="mt-4 rounded-xl bg-fpo-cream px-3.5 py-2.5">
              <p className="tabular-nums text-lg font-semibold text-stone-900">
                {service.price_inr > 0 ? `₹${service.price_inr}` : '₹0'}
                <span className="ml-1.5 text-xs font-normal text-stone-600">
                  / {bi(service.unit_en, service.unit_te)}
                </span>
              </p>
            </div>

            {docs.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-stone-500">{t.common.requiredDocs}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {docs.map((doc) => (
                    <span
                      key={doc}
                      className="rounded-lg border border-stone-200/80 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700"
                    >
                      {doc}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 pb-5">
          <Link
            to={`/farmer/book?service=${encodeURIComponent(service.id)}`}
            className={`w-full ${
              service.is_available ? 'btn-primary' : 'btn-secondary pointer-events-none opacity-50'
            }`}
          >
            <CalendarCheck className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            {t.common.bookNow}
          </Link>
        </div>
      </article>

      {showQr && <ServiceQrModal service={service} onClose={() => setShowQr(false)} />}
    </>
  );
}
