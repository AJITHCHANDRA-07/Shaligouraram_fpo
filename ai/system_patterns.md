# System Patterns

## 1. Visual & Accessibility Tokens
- **Palette**:
  - Primary FPO Green: `#1B5E20` (deep), `#2E7D32` (action), `#E8F5E9` (soft tint)
  - Soil Brown: `#5D4037` (earth accent), `#EFEBE9` (warm neutral)
  - Harvest Yellow: `#F9A825` (highlight/CTA), `#FFF8E1` (banner tint)
  - Surface: `#FAF8F2` (warm off-white), `#FFFFFF` (cards), `#1C1917` (high-contrast ink)
- **Touch Targets**: Minimum `48px` height (`min-h-12`) on all buttons, nav links, and form inputs for low-cost phone usability.
- **Typography**: `Noto Sans Telugu` + `Plus Jakarta Sans` / system-ui fallback, base `16px+`, line-height `1.5+`.

## 2. Bilingual Pattern (`i18n.tsx`)
- `useLanguage()` provides `lang` (`'te' | 'en'`), `setLang`, `t(key)`, and `bi(enText, teText)`.
- Database records store `_en` and `_te` columns so dynamic admin-edited content is bilingual.

## 3. Security & Database Pattern
- Supabase RLS enabled on all tables.
- `public.is_admin()` is `SECURITY DEFINER` checking `profiles.role = 'admin'`.
- `profiles.role` cannot be updated by non-admins.
- `create_booking` & `cancel_booking` & `admin_update_booking_status` are atomic Postgres RPCs that lock `service_slots` and prevent overbooking.
- Graceful fallback data in `src/data/placeholders.ts` when `.env` Supabase keys are not yet configured.

## 4. 3D & Animation Fallback Pattern
- `useDeviceCapability()` checks `prefers-reduced-motion`, `navigator.hardwareConcurrency <= 2`, `navigator.deviceMemory <= 2`, and WebGL availability.
- Home hero lazy-loads `CropField3D` only when capable; otherwise renders `HeroFallback` (lightweight SVG/photo-style illustration).
- GSAP + Lenis initialize only on Home and respect `prefers-reduced-motion`.
