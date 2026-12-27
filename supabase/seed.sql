-- Shaligouraram FPO — 04: Placeholder Seed Data (with Drone & Sprayer Categories)
-- Run this FOURTH in Supabase SQL Editor.

INSERT INTO public.services (
  slug, category, name_en, name_te, description_en, description_te,
  price_inr, unit_en, unit_te, required_docs_en, required_docs_te, is_available, is_placeholder, sort_order
) VALUES
(
  'tractor-machinery-hire',
  'machinery',
  'Tractor & Machinery Hire',
  'ట్రాక్టర్ మరియు యంత్రాల అద్దె',
  'Custom hiring of tractors, rotavators, and harvesters via verified FPO machinery dealers.',
  'ధృవీకరించిన FPO డీలర్ల ద్వారా ట్రాక్టర్, రొటావేటర్ మరియు హార్వెస్టర్ అద్దె సేవలు.',
  700,
  'per hour',
  'గంటకు',
  ARRAY['FPO Member ID / Aadhaar', 'Land Passbook (Pattadar)'],
  ARRAY['FPO సభ్యత్వ కార్డు / ఆధార్', 'పట్టాదార్ పాస్‌బుక్'],
  true, false, 1
),
(
  'agri-drone-spraying',
  'drone',
  'Agri-Drone Spraying Service',
  'అగ్రి-డ్రోన్ పిచికారీ సేవ',
  'Precision drone spraying for paddy, cotton, and pulses — fast coverage with minimal water.',
  'వరి, పత్తి మరియు పప్పుధాన్యాలకు తక్కువ నీటితో వేగవంతమైన డ్రోన్ పిచికారీ సేవ.',
  500,
  'per acre',
  'ఎకరాకు',
  ARRAY['Field Location / Landmark', 'Aadhaar Card'],
  ARRAY['పొలం లొకేషన్', 'ఆధార్ కార్డు'],
  true, false, 2
),
(
  'crop-advice',
  'crop_advice',
  'Crop Advisory & Pest Guidance',
  'పంట సలహా మరియు చీడపీడల నివారణ',
  'One-on-one agronomy consultation for pest management, irrigation scheduling, and seasonal planning.',
  'చీడపీడల నివారణ, నీటి యాజమాన్యం మరియు సీజనల్ పంట ప్రణాళికపై నిపుణుల సలహాలు.',
  0,
  'Free for members',
  'సభ్యులకు ఉచితం',
  ARRAY['Crop Photo (optional)', 'FPO Member Phone'],
  ARRAY['పంట ఫోటో (ఐచ్ఛికం)', 'FPO సభ్యుని ఫోన్ నంబర్'],
  true, false, 3
)
ON CONFLICT (slug) DO NOTHING;

-- Generate 7 days of slots
INSERT INTO public.service_slots (service_id, dealer_id, slot_date, time_window, label_en, label_te, max_capacity)
SELECT
  s.id,
  s.dealer_id,
  (CURRENT_DATE + d.offset_days)::date,
  w.time_window,
  w.label_en,
  w.label_te,
  CASE WHEN s.category IN ('machinery', 'drone') THEN 1 ELSE 5 END
FROM public.services s
CROSS JOIN (SELECT generate_series(1, 7) AS offset_days) d
CROSS JOIN (
  VALUES
    ('morning', 'Morning (7:00 AM - 12:00 PM)', 'ఉదయం (7:00 - 12:00)'),
    ('afternoon', 'Afternoon (2:00 PM - 6:00 PM)', 'మధ్యాహ్నం (2:00 - 6:00)')
) AS w(time_window, label_en, label_te)
ON CONFLICT (service_id, slot_date, time_window) DO NOTHING;
