-- Shaligouraram FPO — Migration V7: Dealer Services Management & Live Sync
-- Run this in Supabase Dashboard -> SQL Editor.

-- 0. Ensure services.image_url and dealers.aadhar_number columns exist
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.dealers ADD COLUMN IF NOT EXISTS aadhar_number text;

-- 1. Enable Realtime on services so Dealer adds/price edits render immediately on Farmer & Admin pages
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'services'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.services;
  END IF;
END $$;

-- 2. Dealer Add/Update Service RPC (syncs straight to Farmer Services & Admin Stats)
CREATE OR REPLACE FUNCTION public.dealer_add_service(
  p_dealer_id uuid,
  p_name_en text,
  p_name_te text,
  p_price_inr numeric,
  p_unit_en text,
  p_unit_te text,
  p_category text DEFAULT 'machinery',
  p_image_url text DEFAULT NULL,
  p_description_en text DEFAULT '',
  p_description_te text DEFAULT ''
)
RETURNS public.services
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug text;
  v_effective_dealer_id uuid;
  v_service public.services%ROWTYPE;
BEGIN
  IF char_length(trim(COALESCE(p_name_en, ''))) < 2 THEN
    RAISE EXCEPTION 'Service title is required';
  END IF;
  IF p_price_inr IS NULL OR p_price_inr < 0 THEN
    RAISE EXCEPTION 'Valid price is required';
  END IF;

  SELECT id INTO v_effective_dealer_id FROM public.dealers WHERE id = p_dealer_id LIMIT 1;
  IF v_effective_dealer_id IS NULL THEN
    SELECT id INTO v_effective_dealer_id FROM public.dealers ORDER BY created_at ASC LIMIT 1;
  END IF;

  v_slug := lower(regexp_replace(trim(p_name_en), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6);

  INSERT INTO public.services (
    dealer_id,
    slug,
    category,
    name_en,
    name_te,
    description_en,
    description_te,
    price_inr,
    unit_en,
    unit_te,
    image_url,
    is_available,
    sort_order
  )
  VALUES (
    v_effective_dealer_id,
    v_slug,
    COALESCE(NULLIF(trim(p_category), ''), 'machinery'),
    trim(p_name_en),
    COALESCE(NULLIF(trim(p_name_te), ''), trim(p_name_en)),
    COALESCE(NULLIF(trim(p_description_en), ''), trim(p_name_en)),
    COALESCE(NULLIF(trim(p_description_te), ''), trim(p_name_en)),
    p_price_inr,
    trim(p_unit_en),
    COALESCE(NULLIF(trim(p_unit_te), ''), trim(p_unit_en)),
    NULLIF(trim(COALESCE(p_image_url, '')), ''),
    true,
    (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM public.services)
  )
  RETURNING * INTO v_service;

  RETURN v_service;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_add_service(uuid, text, text, numeric, text, text, text, text, text, text) TO anon, authenticated;

-- 3. Dealer Update Service Title / Price / Image / Availability RPC
CREATE OR REPLACE FUNCTION public.dealer_update_service(
  p_service_id uuid,
  p_price_inr numeric DEFAULT NULL,
  p_unit_en text DEFAULT NULL,
  p_unit_te text DEFAULT NULL,
  p_image_url text DEFAULT NULL,
  p_is_available boolean DEFAULT NULL,
  p_name_en text DEFAULT NULL,
  p_name_te text DEFAULT NULL
)
RETURNS public.services
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
BEGIN
  UPDATE public.services
  SET
    name_en = COALESCE(NULLIF(trim(COALESCE(p_name_en, '')), ''), name_en),
    name_te = COALESCE(NULLIF(trim(COALESCE(p_name_te, '')), ''), name_te),
    price_inr = COALESCE(p_price_inr, price_inr),
    unit_en = COALESCE(NULLIF(trim(COALESCE(p_unit_en, '')), ''), unit_en),
    unit_te = COALESCE(NULLIF(trim(COALESCE(p_unit_te, '')), ''), unit_te),
    image_url = COALESCE(NULLIF(trim(COALESCE(p_image_url, '')), ''), image_url),
    is_available = COALESCE(p_is_available, is_available)
  WHERE id = p_service_id
  RETURNING * INTO v_service;

  RETURN v_service;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_update_service(uuid, numeric, text, text, text, boolean, text, text) TO anon, authenticated;

-- 3b. Dealer Delete Own Service RPC
CREATE OR REPLACE FUNCTION public.dealer_delete_service(
  p_service_id uuid,
  p_dealer_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.services
  WHERE id = p_service_id AND dealer_id = p_dealer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_delete_service(uuid, uuid) TO anon, authenticated;

-- 4. Resolve or create a unique Dealer row by phone number (last 10 digits match)
CREATE OR REPLACE FUNCTION public.dealer_get_or_create_by_phone(p_phone text)
RETURNS public.dealers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_last10 text := right(v_clean, 10);
  v_dealer public.dealers%ROWTYPE;
BEGIN
  IF char_length(v_last10) < 10 THEN
    RAISE EXCEPTION 'Valid 10-digit mobile number required';
  END IF;

  SELECT * INTO v_dealer
  FROM public.dealers
  WHERE right(regexp_replace(COALESCE(phone, ''), '\D', '', 'g'), 10) = v_last10
  ORDER BY created_at ASC
  LIMIT 1;

  IF FOUND THEN
    RETURN v_dealer;
  END IF;

  INSERT INTO public.dealers (
    owner_id,
    business_name_en,
    business_name_te,
    service_category,
    phone,
    village,
    is_active
  )
  VALUES (
    gen_random_uuid(),
    'Dealer ' || v_last10,
    'డీలర్ ' || v_last10,
    'machinery',
    '+91' || v_last10,
    'Shaligouraram',
    true
  )
  RETURNING * INTO v_dealer;

  RETURN v_dealer;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_get_or_create_by_phone(text) TO anon, authenticated;

-- 5. Resolve & link existing Dealer row by owner_id OR mobile number (last 10 digits)
-- Ensures a dealer logging in with the same mobile number always sees their previously added services.
CREATE OR REPLACE FUNCTION public.dealer_resolve_for_user(
  p_user_id uuid,
  p_phone text DEFAULT ''
)
RETURNS public.dealers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_last10 text := CASE WHEN char_length(v_clean) >= 10 THEN right(v_clean, 10) ELSE '' END;
  v_dealer public.dealers%ROWTYPE;
BEGIN
  -- Prefer a dealer row matching either owner_id or the same 10-digit mobile number,
  -- prioritizing active dealers and those that already own services.
  SELECT d.* INTO v_dealer
  FROM public.dealers d
  WHERE d.owner_id = p_user_id
     OR (
       v_last10 <> ''
       AND right(regexp_replace(COALESCE(d.phone, ''), '\D', '', 'g'), 10) = v_last10
     )
  ORDER BY
    d.is_active DESC,
    EXISTS (SELECT 1 FROM public.services s WHERE s.dealer_id = d.id) DESC,
    (d.owner_id = p_user_id) DESC,
    d.created_at ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Link owner_id to the current authenticated user so future queries & RLS match seamlessly
  IF p_user_id IS NOT NULL AND v_dealer.owner_id IS DISTINCT FROM p_user_id THEN
    UPDATE public.dealers
    SET owner_id = p_user_id
    WHERE id = v_dealer.id
    RETURNING * INTO v_dealer;
  END IF;

  RETURN v_dealer;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_resolve_for_user(uuid, text) TO authenticated;

-- 6. Fetch dealer-scoped Services, Bookings & Drivers by dealer_id
CREATE OR REPLACE FUNCTION public.dealer_get_dashboard_data(p_dealer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN jsonb_build_object(
    'services', COALESCE(
      (SELECT jsonb_agg(to_jsonb(s) ORDER BY s.sort_order ASC, s.created_at DESC)
       FROM public.services s WHERE s.dealer_id = p_dealer_id),
      '[]'::jsonb
    ),
    'drivers', COALESCE(
      (SELECT jsonb_agg(to_jsonb(d) ORDER BY d.created_at DESC)
       FROM public.dealer_drivers d WHERE d.dealer_id = p_dealer_id),
      '[]'::jsonb
    ),
    'bookings', COALESCE(
      (SELECT jsonb_agg(
        to_jsonb(b) || jsonb_build_object(
          'services', (SELECT jsonb_build_object('name_en', sv.name_en, 'name_te', sv.name_te) FROM public.services sv WHERE sv.id = b.service_id),
          'service_slots', (SELECT jsonb_build_object('slot_date', sl.slot_date, 'label_en', sl.label_en, 'label_te', sl.label_te) FROM public.service_slots sl WHERE sl.id = b.slot_id),
          'profiles', (SELECT jsonb_build_object('full_name', pr.full_name, 'phone', pr.phone, 'village', pr.village) FROM public.profiles pr WHERE pr.id = b.farmer_id),
          'dealer_drivers', (SELECT jsonb_build_object('id', dr.id, 'driver_name', dr.driver_name, 'whatsapp_phone', dr.whatsapp_phone, 'vehicle_no', dr.vehicle_no) FROM public.dealer_drivers dr WHERE dr.id = b.assigned_driver_id)
        )
        ORDER BY b.created_at DESC
      )
      FROM public.bookings b WHERE b.dealer_id = p_dealer_id),
      '[]'::jsonb
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.dealer_get_dashboard_data(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
