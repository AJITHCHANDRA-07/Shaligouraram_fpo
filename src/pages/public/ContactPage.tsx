import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function ContactPage() {
  const { lang, t } = useLanguage();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-extrabold text-fpo-green-dark">{t.nav.contact}</h1>
        <p className="mt-1 text-stone-700">
          {lang === 'te'
            ? 'శాలిగౌరారం FPO కార్యాలయ వివరాలు'
            : 'Reach Shaligouraram FPO office during working hours.'}
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-2xl bg-fpo-cream p-5">
            <MapPin className="mt-1 h-6 w-6 shrink-0 text-fpo-green" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-stone-900">
                {lang === 'te' ? 'కార్యాలయ చిరునామా' : 'Office Address'}
              </h2>
              <p className="mt-1 text-sm text-stone-700">
                {lang === 'te'
                  ? 'శాలిగౌరారం ప్రధాన రహదారి, శాలిగౌరారం మండలం, నల్లగొండ జిల్లా, తెలంగాణ - 508210'
                  : 'Main Road, Shaligouraram Mandal, Nalgonda District, Telangana - 508210'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-fpo-cream p-5">
            <Phone className="mt-1 h-6 w-6 shrink-0 text-fpo-green" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-stone-900">
                {lang === 'te' ? 'ఫోన్ & హెల్ప్‌డెస్క్' : 'Phone & Helpdesk'}
              </h2>
              <p className="mt-1 text-sm text-stone-700">
                <a href="tel:8985685318" className="hover:underline">8985685318</a> /{' '}
                <a href="tel:6281249400" className="hover:underline">6281249400</a>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-fpo-cream p-5">
            <Clock className="mt-1 h-6 w-6 shrink-0 text-fpo-soil" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-stone-900">
                {lang === 'te' ? 'పని వేళలు' : 'Working Hours'}
              </h2>
              <p className="mt-1 text-sm text-stone-700">
                {lang === 'te'
                  ? 'సోమవారం - శనివారం: ఉదయం 9:00 నుండి సాయంత్రం 6:00 వరకు'
                  : 'Monday – Saturday: 9:00 AM to 6:00 PM'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-fpo-cream p-5">
            <Mail className="mt-1 h-6 w-6 shrink-0 text-fpo-harvest-dark" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-stone-900">
                {lang === 'te' ? 'ఇమెయిల్' : 'Email'}
              </h2>
              <p className="mt-1 text-sm text-stone-700">office@shaligouraramfpo.org</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
