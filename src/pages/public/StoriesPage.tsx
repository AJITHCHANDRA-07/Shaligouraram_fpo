import { useEffect, useState } from 'react';
import { Quote } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';
import { fetchStories } from '../../lib/dataApi';
import { PLACEHOLDER_STORIES } from '../../data/placeholders';
import type { FarmerStory } from '../../types/database';

export function StoriesPage() {
  const { lang, bi, t } = useLanguage();
  const [stories, setStories] = useState<FarmerStory[]>(PLACEHOLDER_STORIES);

  useEffect(() => {
    fetchStories().then(setStories);
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-3xl font-extrabold text-fpo-green-dark">{t.nav.stories}</h1>
        <p className="mt-1 text-stone-700">
          {lang === 'te'
            ? 'శాలిగౌరారం FPO సేవలను ఉపయోగిస్తున్న రైతు సభ్యుల అనుభవాలు.'
            : 'Stories from Shaligouraram FPO farmer members.'}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {stories.map((story) => (
          <article
            key={story.id}
            className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <Quote className="h-7 w-7 text-fpo-harvest" aria-hidden="true" />
            <p className="mt-3 text-base leading-relaxed text-stone-800">
              {bi(story.story_en, story.story_te)}
            </p>
            <div className="mt-5 border-t border-stone-100 pt-3">
              <p className="font-bold text-fpo-green-dark">
                {bi(story.farmer_name_en, story.farmer_name_te)}
              </p>
              <p className="text-xs font-medium text-stone-600">
                {bi(story.village_en, story.village_te)} • {bi(story.crop_en, story.crop_te)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
