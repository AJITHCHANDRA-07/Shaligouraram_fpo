import { Building2, Handshake, Target } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

export function AboutPage() {
  const { lang, t } = useLanguage();

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className="relative h-56 w-full sm:h-72">
          <img
            src="/images/farmers-gathering.jpg"
            alt={
              lang === 'te'
                ? 'శాలిగౌరారం FPO రైతు సభ్యుల సమావేశం'
                : 'Telangana farmers gathering at Shaligouraram FPO center'
            }
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-stone-950/20 to-transparent" />
          <h1 className="absolute bottom-5 left-6 text-3xl font-extrabold text-white sm:text-4xl">
            {t.nav.about}
          </h1>
        </div>

        <div className="p-6 sm:p-8">
          <p className="text-base leading-relaxed text-stone-700">
            {lang === 'te'
              ? 'శాలిగౌరారం FPO (రైతు ఉత్పత్తిదారుల సంస్థ) తెలంగాణలోని నల్లగొండ జిల్లా శాలిగౌరారం మండలంలోని చిన్న మరియు సన్నకారు రైతుల సమిష్టి సంస్థ.'
              : 'Shaligouraram FPO is a farmer-owned collective in Shaligouraram Mandal, Nalgonda District, Telangana, formed to improve input access, farm mechanisation, and market linkage.'}
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl bg-fpo-cream p-5">
              <Target className="h-7 w-7 text-fpo-green" aria-hidden="true" />
              <h2 className="mt-3 font-bold text-stone-900">
                {lang === 'te' ? 'మా లక్ష్యం' : 'Our Mission'}
              </h2>
              <p className="mt-1.5 text-sm text-stone-700">
                {lang === 'te'
                  ? 'సాగు ఖర్చులను తగ్గించడం మరియు పంటలకు సరైన మార్కెట్ ధర కల్పించడం.'
                  : 'Reduce cultivation costs and help farmer members realise better prices collectively.'}
              </p>
            </div>
            <div className="rounded-2xl bg-fpo-cream p-5">
              <Handshake className="h-7 w-7 text-fpo-soil" aria-hidden="true" />
              <h2 className="mt-3 font-bold text-stone-900">
                {lang === 'te' ? 'సభ్యత్వ విలువలు' : 'Member-First Values'}
              </h2>
              <p className="mt-1.5 text-sm text-stone-700">
                {lang === 'te'
                  ? 'పారదర్శక ధరలు, డిజిటల్ బుకింగ్ రసీదు మరియు అందరికీ సమాన అవకాశం.'
                  : 'Transparent rates, digital booking confirmations, and equal access for every member.'}
              </p>
            </div>
            <div className="rounded-2xl bg-fpo-cream p-5">
              <Building2 className="h-7 w-7 text-fpo-harvest-dark" aria-hidden="true" />
              <h2 className="mt-3 font-bold text-stone-900">
                {lang === 'te' ? 'సంస్థ వివరాలు [PLACEHOLDER]' : 'Registration Details [PLACEHOLDER]'}
              </h2>
              <p className="mt-1.5 text-sm text-stone-700">
                {lang === 'te'
                  ? '[PLACEHOLDER] రిజిస్ట్రేషన్ నంబర్, డైరెక్టర్ల బోర్డు మరియు వార్షిక నివేదిక వివరాలు ఇక్కడ చేర్చబడతాయి.'
                  : '[PLACEHOLDER] Official FPO registration number, Board of Directors, and member count to be updated by FPO staff.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
