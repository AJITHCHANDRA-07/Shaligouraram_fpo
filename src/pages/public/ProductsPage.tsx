import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Wheat } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { fetchProductsCrops } from '../../lib/dataApi';
import { PLACEHOLDER_PRODUCTS } from '../../data/placeholders';
import type { ProductCrop } from '../../types/database';

export function ProductsPage() {
  const { lang, bi, t } = useLanguage();
  const [items, setItems] = useState<ProductCrop[]>(PLACEHOLDER_PRODUCTS);
  const [filter, setFilter] = useState<'all' | 'input_product' | 'fpo_crop'>('all');

  useEffect(() => {
    fetchProductsCrops().then(setItems);
  }, []);

  const visible = items.filter((item) => (filter === 'all' ? true : item.type === filter));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-fpo-green-dark">{t.nav.products}</h1>
          <p className="mt-1 text-stone-700">
            {lang === 'te'
              ? 'విత్తనాలు, ఎరువులు మరియు FPO రైతులు పండించే పంటలు.'
              : 'Farm inputs supplied by the FPO and seasonal crops aggregated from members.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter products and crops">
          {(
            [
              { id: 'all', en: 'All', te: 'అన్నీ' },
              { id: 'input_product', en: 'Seeds & Inputs', te: 'విత్తనాలు & ఎరువులు' },
              { id: 'fpo_crop', en: 'FPO Crops', te: 'FPO పంటలు' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-11 rounded-xl px-4 text-sm font-bold transition-colors ${
                filter === tab.id
                  ? 'bg-fpo-green text-white'
                  : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
              }`}
            >
              {lang === 'te' ? tab.te : tab.en}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {visible.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-fpo-green-light px-3 py-1 text-xs font-bold text-fpo-green-dark">
                  {item.type === 'input_product' ? (
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Wheat className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {item.type === 'input_product'
                    ? lang === 'te'
                      ? 'వ్యవసాయ ఇన్‌పుట్'
                      : 'Input Supply'
                    : lang === 'te'
                    ? 'FPO పంట'
                    : 'FPO Crop'}
                </span>
                <span className="text-xs font-semibold text-fpo-soil">
                  {bi(item.season_en, item.season_te)}
                </span>
              </div>

              <h2 className="mt-3 text-xl font-bold text-stone-900">
                {bi(item.name_en, item.name_te)}
              </h2>
              <p className="mt-2 text-sm text-stone-700">
                {bi(item.description_en, item.description_te)}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              <span className="text-sm font-bold text-fpo-harvest-dark">
                {bi(item.price_note_en, item.price_note_te)}
              </span>
              <Link to="/enquiry" className="btn-secondary min-h-10 px-4 py-2 text-sm">
                {t.nav.enquiry}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
