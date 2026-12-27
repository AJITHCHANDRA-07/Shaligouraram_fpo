import { Sprout, Sun } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function HeroFallback() {
  const { lang } = useLanguage();

  return (
    <div className="relative h-72 w-full overflow-hidden rounded-3xl border border-emerald-200 bg-emerald-950 shadow-lg sm:h-96">
      <img
        src="/images/paddy-field-hero.jpg"
        alt={
          lang === 'te'
            ? 'శాలిగౌరారం పచ్చని వరి పొలాలు'
            : 'Lush green and golden paddy rice fields in Shaligouraram, Telangana'
        }
        loading="eager"
        decoding="async"
        className="h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-stone-950/15 to-transparent" />
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl bg-white/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fpo-green-light text-fpo-green">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-stone-900">
              {lang === 'te' ? 'శాలిగౌరారం వరి పొలాలు' : 'Shaligouraram Paddy Fields'}
            </p>
            <p className="text-[11px] font-medium text-stone-600">
              {lang === 'te' ? 'తెలంగాణ సోనా & RNR వరి' : 'Telangana Sona & RNR Paddy'}
            </p>
          </div>
        </div>
        <Sun className="h-5 w-5 shrink-0 text-fpo-harvest" aria-hidden="true" />
      </div>
    </div>
  );
}
