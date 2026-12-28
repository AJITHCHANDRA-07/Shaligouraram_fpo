import { Link } from 'react-router-dom';
import { MapPin, Phone, Sprout } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function Footer() {
  const { lang, t } = useLanguage();

  return (
    <footer className="mt-8 w-full overflow-x-clip border-t border-stone-200 bg-fpo-green-dark text-stone-100 md:mt-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-7 sm:grid-cols-2 sm:gap-8 sm:px-6 md:py-10 lg:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fpo-harvest text-stone-950">
              <Sprout className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold">{t.fpoName}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-emerald-100">
            {lang === 'te'
              ? 'శాలిగౌరారం మండల రైతుల ఆర్థిక అభ్యున్నతి మరియు సహకార వ్యవసాయ సేవల కోసం పనిచేస్తున్న రైతు ఉత్పత్తిదారుల సంస్థ.'
              : 'Farmer Producer Organisation serving farmer members across Shaligouraram Mandal, Nalgonda District, Telangana.'}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-fpo-harvest">
            {lang === 'te' ? 'ముఖ్య లింకులు' : 'Quick Links'}
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link to="/services" className="hover:underline">{t.nav.services}</Link></li>
            <li><Link to="/products" className="hover:underline">{t.nav.products}</Link></li>
            <li><Link to="/enquiry" className="hover:underline">{t.nav.enquiry}</Link></li>
            <li><Link to="/login" className="hover:underline">{t.nav.login}</Link></li>
            <li><Link to="/dealer/login" className="hover:underline">{lang === 'te' ? 'డీలర్ లాగిన్' : 'Dealer Login'}</Link></li>
            <li><Link to="/admin/login" className="hover:underline">{lang === 'te' ? 'స్టాఫ్ అడ్మిన్ లాగిన్' : 'Staff Admin Login'}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-fpo-harvest">
            {t.nav.contact}
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-emerald-100">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fpo-harvest" aria-hidden="true" />
              <span>
                {lang === 'te'
                  ? 'శాలిగౌరారం మండలం, నల్లగొండ జిల్లా, తెలంగాణ - 508210'
                  : 'Shaligouraram Mandal, Nalgonda District, Telangana - 508210'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-fpo-harvest" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <a href="tel:8985685318" className="hover:underline">8985685318</a>
                <a href="tel:6281249400" className="hover:underline">6281249400</a>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-emerald-800/80 px-4 pb-20 pt-4 text-center text-xs text-emerald-200 md:py-4">
        © 2018 ➔ {Math.max(2027, new Date().getFullYear() + 1)} ∞ {t.fpoName}.{' '}
        {lang === 'te'
          ? 'NABARD సహకారంతో ఏర్పాటు చేయడం జరిగింది • ఆధునిక అగ్రి-టెక్నాలజీతో రైతుల అభ్యున్నతి వైపు నిరంతర ప్రయాణం.'
          : 'Established with the support of NABARD • Moving forward with modern Agri-Technology.'}
      </div>
    </footer>
  );
}
