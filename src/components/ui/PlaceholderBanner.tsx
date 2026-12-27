import { AlertTriangle, Info } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { isSupabaseConfigured } from '../../lib/supabase';

export function PlaceholderBanner({ showDemoNotice = true }: { showDemoNotice?: boolean }) {
  const { t } = useLanguage();

  return (
    <div className="space-y-2">
      {showDemoNotice && !isSupabaseConfigured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-fpo-harvest-light px-4 py-3 text-sm text-stone-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-fpo-harvest-dark" aria-hidden="true" />
          <p>{t.common.supabaseDemoBanner}</p>
        </div>
      )}
      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-fpo-green/20 bg-fpo-green-light/60 px-4 py-3 text-sm text-fpo-green-dark"
      >
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-fpo-green" aria-hidden="true" />
        <p>{t.common.placeholderNotice}</p>
      </div>
    </div>
  );
}
