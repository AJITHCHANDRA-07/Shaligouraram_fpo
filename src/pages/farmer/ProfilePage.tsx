import { useState } from 'react';
import { useLanguage } from '../../lib/i18n';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { profileSchema } from '../../lib/validation';

export function ProfilePage() {
  const { lang, setLang, t } = useLanguage();
  const { user, profile, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [village, setVillage] = useState(profile?.village || '');
  const [mandal, setMandal] = useState(profile?.mandal || 'Shaligouraram');
  const [district, setDistrict] = useState(profile?.district || 'Nalgonda');
  const [landAcres, setLandAcres] = useState(String(profile?.land_acres ?? '0'));
  const [crops, setCrops] = useState((profile?.primary_crops || []).join(', '));
  const [prefLang, setPrefLang] = useState<'te' | 'en'>(profile?.preferred_language || lang);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    const parsed = profileSchema.safeParse({
      full_name: fullName,
      village,
      mandal,
      district,
      land_acres: landAcres,
      primary_crops: crops,
      preferred_language: prefLang,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check your profile fields');
      return;
    }

    if (!user) return;
    setSaving(true);
    const cropsArray = parsed.data.primary_crops
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        full_name: parsed.data.full_name,
        village: parsed.data.village,
        mandal: parsed.data.mandal,
        district: parsed.data.district,
        land_acres: parsed.data.land_acres,
        primary_crops: cropsArray,
        preferred_language: parsed.data.preferred_language,
      })
      .eq('id', user.id);

    setSaving(false);
    if (updateErr) {
      setError(updateErr.message);
    } else {
      setLang(parsed.data.preferred_language);
      await refreshProfile();
      setStatusMsg(lang === 'te' ? 'ప్రొఫైల్ సేవ్ చేయబడింది!' : 'Profile saved!');
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-4 shadow-sm md:rounded-3xl md:p-8">
      <h1 className="text-2xl font-extrabold text-fpo-green-dark">{t.farmerNav.profile}</h1>
      <p className="mt-1 text-sm text-stone-600">{profile?.phone}</p>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {statusMsg && (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          {statusMsg}
        </p>
      )}

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div>
          <label htmlFor="prof-name" className="mb-1 block text-sm font-bold text-stone-800">
            {lang === 'te' ? 'పూర్తి పేరు *' : 'Full Name *'}
          </label>
          <input
            id="prof-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-village" className="mb-1 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'గ్రామం *' : 'Village *'}
            </label>
            <input
              id="prof-village"
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-mandal" className="mb-1 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'మండలం' : 'Mandal'}
            </label>
            <input
              id="prof-mandal"
              type="text"
              value={mandal}
              onChange={(e) => setMandal(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-district" className="mb-1 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'జిల్లా' : 'District'}
            </label>
            <input
              id="prof-district"
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
            />
          </div>
          <div>
            <label htmlFor="prof-acres" className="mb-1 block text-sm font-bold text-stone-800">
              {lang === 'te' ? 'భూమి (ఎకరాలలో)' : 'Land (Acres)'}
            </label>
            <input
              id="prof-acres"
              type="number"
              step="0.5"
              min="0"
              value={landAcres}
              onChange={(e) => setLandAcres(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-crops" className="mb-1 block text-sm font-bold text-stone-800">
            {lang === 'te' ? 'ప్రధాన పంటలు (కామాతో విడదీయండి)' : 'Primary Crops (comma separated)'}
          </label>
          <input
            id="prof-crops"
            type="text"
            placeholder="Paddy, Cotton, Red Gram"
            value={crops}
            onChange={(e) => setCrops(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-stone-300 px-4 text-base"
          />
        </div>

        <div>
          <label htmlFor="prof-lang" className="mb-1 block text-sm font-bold text-stone-800">
            {lang === 'te' ? 'భాష' : 'Preferred Language'}
          </label>
          <select
            id="prof-lang"
            value={prefLang}
            onChange={(e) => setPrefLang(e.target.value as 'te' | 'en')}
            className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base"
          >
            <option value="te">తెలుగు (Telugu)</option>
            <option value="en">English</option>
          </select>
        </div>

        <button type="submit" disabled={saving} className="btn-primary w-full">
          {saving ? t.common.loading : t.common.save}
        </button>
      </form>
    </div>
  );
}
