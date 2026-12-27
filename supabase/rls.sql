-- Shaligouraram FPO — 02: Row Level Security (RLS) for Farmers, Dealers, and FPO Admins
-- Run this SECOND in Supabase SQL Editor.

-- Table & Function Grants (RLS still enforces row-level access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.services, public.service_slots, public.dealers, public.products_crops, public.farmer_stories, public.notices TO anon, authenticated;
GRANT INSERT ON public.enquiries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dealers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dealer_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

-- Server-side admin check
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

-- Server-side dealer ownership check
CREATE OR REPLACE FUNCTION public.is_dealer_owner(p_dealer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dealers d
    JOIN public.profiles p ON p.id = d.owner_id
    WHERE d.id = p_dealer_id
      AND d.owner_id = auth.uid()
      AND d.is_active = true
      AND p.is_active = true
  );
$$;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
FOR SELECT USING (
  auth.uid() = id
  OR public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.farmer_id = profiles.id AND public.is_dealer_owner(b.dealer_id)
  )
);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
FOR INSERT WITH CHECK (auth.uid() = id AND role = 'farmer');

DROP POLICY IF EXISTS "profiles_update_own_safe" ON public.profiles;
CREATE POLICY "profiles_update_own_safe" ON public.profiles
FOR UPDATE USING (auth.uid() = id OR public.is_admin())
WITH CHECK (
  public.is_admin()
  OR (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  )
);

-- DEALERS (public sees active dealers; owner sees own; authenticated user can submit pending request; admin manages all)
DROP POLICY IF EXISTS "dealers_read" ON public.dealers;
CREATE POLICY "dealers_read" ON public.dealers
FOR SELECT USING (is_active = true OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "dealers_insert_pending" ON public.dealers;
CREATE POLICY "dealers_insert_pending" ON public.dealers
FOR INSERT WITH CHECK (auth.uid() = owner_id AND is_active = false);

DROP POLICY IF EXISTS "dealers_admin_write" ON public.dealers;
CREATE POLICY "dealers_admin_write" ON public.dealers
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- DEALER DRIVERS (only owning active dealer or admin)
DROP POLICY IF EXISTS "drivers_dealer_or_admin" ON public.dealer_drivers;
CREATE POLICY "drivers_dealer_or_admin" ON public.dealer_drivers
FOR ALL USING (public.is_dealer_owner(dealer_id) OR public.is_admin())
WITH CHECK (public.is_dealer_owner(dealer_id) OR public.is_admin());

-- SERVICES (public sees active/FPO services; dealer edits own; admin edits all)
DROP POLICY IF EXISTS "services_public_read" ON public.services;
CREATE POLICY "services_public_read" ON public.services
FOR SELECT USING (true);

DROP POLICY IF EXISTS "services_dealer_or_admin_write" ON public.services;
CREATE POLICY "services_dealer_or_admin_write" ON public.services
FOR ALL USING (public.is_admin() OR public.is_dealer_owner(dealer_id))
WITH CHECK (public.is_admin() OR public.is_dealer_owner(dealer_id));

-- SERVICE SLOTS
DROP POLICY IF EXISTS "slots_public_read" ON public.service_slots;
CREATE POLICY "slots_public_read" ON public.service_slots
FOR SELECT USING (true);

DROP POLICY IF EXISTS "slots_dealer_or_admin_write" ON public.service_slots;
CREATE POLICY "slots_dealer_or_admin_write" ON public.service_slots
FOR ALL USING (public.is_admin() OR public.is_dealer_owner(dealer_id))
WITH CHECK (public.is_admin() OR public.is_dealer_owner(dealer_id));

-- BOOKINGS (farmer sees own; owning dealer sees only their service bookings; admin sees all)
DROP POLICY IF EXISTS "bookings_select_scoped" ON public.bookings;
CREATE POLICY "bookings_select_scoped" ON public.bookings
FOR SELECT USING (
  auth.uid() = farmer_id
  OR public.is_dealer_owner(dealer_id)
  OR public.is_admin()
);

DROP POLICY IF EXISTS "bookings_admin_update" ON public.bookings;
CREATE POLICY "bookings_admin_update" ON public.bookings
FOR UPDATE USING (public.is_admin() OR public.is_dealer_owner(dealer_id))
WITH CHECK (public.is_admin() OR public.is_dealer_owner(dealer_id));

-- PRODUCTS & CROPS
DROP POLICY IF EXISTS "products_public_read" ON public.products_crops;
CREATE POLICY "products_public_read" ON public.products_crops FOR SELECT USING (true);

DROP POLICY IF EXISTS "products_admin_write" ON public.products_crops;
CREATE POLICY "products_admin_write" ON public.products_crops
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- FARMER STORIES
DROP POLICY IF EXISTS "stories_public_read" ON public.farmer_stories;
CREATE POLICY "stories_public_read" ON public.farmer_stories
FOR SELECT USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "stories_admin_write" ON public.farmer_stories;
CREATE POLICY "stories_admin_write" ON public.farmer_stories
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ENQUIRIES
DROP POLICY IF EXISTS "enquiries_insert_any" ON public.enquiries;
CREATE POLICY "enquiries_insert_any" ON public.enquiries
FOR INSERT WITH CHECK (farmer_id IS NULL OR farmer_id = auth.uid());

DROP POLICY IF EXISTS "enquiries_select_own_or_admin" ON public.enquiries;
CREATE POLICY "enquiries_select_own_or_admin" ON public.enquiries
FOR SELECT USING (
  (auth.uid() IS NOT NULL AND farmer_id = auth.uid())
  OR public.is_admin()
);

DROP POLICY IF EXISTS "enquiries_admin_update" ON public.enquiries;
CREATE POLICY "enquiries_admin_update" ON public.enquiries
FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- NOTICES
DROP POLICY IF EXISTS "notices_read" ON public.notices;
CREATE POLICY "notices_read" ON public.notices
FOR SELECT USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "notices_admin_write" ON public.notices;
CREATE POLICY "notices_admin_write" ON public.notices
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public) VALUES ('public-assets', 'public-assets', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) VALUES ('farmer-documents', 'farmer-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "public_assets_read" ON storage.objects;
CREATE POLICY "public_assets_read" ON storage.objects
FOR SELECT USING (bucket_id = 'public-assets');

DROP POLICY IF EXISTS "public_assets_admin_write" ON storage.objects;
CREATE POLICY "public_assets_admin_write" ON storage.objects
FOR ALL USING (bucket_id = 'public-assets' AND public.is_admin())
WITH CHECK (bucket_id = 'public-assets' AND public.is_admin());

DROP POLICY IF EXISTS "farmer_docs_own_or_admin" ON storage.objects;
CREATE POLICY "farmer_docs_own_or_admin" ON storage.objects
FOR ALL USING (
  bucket_id = 'farmer-documents'
  AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
)
WITH CHECK (
  bucket_id = 'farmer-documents'
  AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
);
