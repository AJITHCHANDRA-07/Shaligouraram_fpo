-- Shaligouraram FPO — Migration V3: Home Slideshow & DB-Verified Admin Access
-- Run this in Supabase Dashboard -> SQL Editor.

-- 1. Authorised Admin Numbers (stored in DB, never in frontend code)
CREATE TABLE IF NOT EXISTS public.authorized_admins (
  phone text PRIMARY KEY,
  label text DEFAULT 'FPO Staff Admin',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.authorized_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authorized_admins_admin_read" ON public.authorized_admins;
CREATE POLICY "authorized_admins_admin_read" ON public.authorized_admins
FOR SELECT USING (public.is_admin());

INSERT INTO public.authorized_admins (phone, label, is_active)
VALUES
  ('+919010265817', 'Primary FPO Admin', true),
  ('+916281249400', 'FPO Admin (6281249400)', true)
ON CONFLICT (phone) DO UPDATE SET is_active = true;

-- 2. Home Slideshow Images Table
CREATE TABLE IF NOT EXISTS public.home_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  caption_en text NOT NULL DEFAULT '',
  caption_te text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.home_slides ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.home_slides TO anon, authenticated;

DROP POLICY IF EXISTS "home_slides_public_read" ON public.home_slides;
CREATE POLICY "home_slides_public_read" ON public.home_slides
FOR SELECT USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "home_slides_admin_write" ON public.home_slides;
CREATE POLICY "home_slides_admin_write" ON public.home_slides
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seed initial HD slides if empty
INSERT INTO public.home_slides (image_url, caption_en, caption_te, sort_order, is_active)
SELECT * FROM (
  VALUES
    ('/images/tractor-field.jpg', 'Tractor & Rotavator Hire', 'ట్రాక్టర్ మరియు రొటావేటర్ అద్దె', 1, true),
    ('/images/agri-drone.jpg', 'Agri-Drone Precision Spraying', 'అగ్రి-డ్రోన్ పిచికారీ సేవ', 2, true),
    ('/images/farmers-gathering.jpg', 'Shaligouraram FPO Farmer Members', 'శాలిగౌరారం FPO రైతు సభ్యులు', 3, true),
    ('/images/paddy-grain-closeup.jpg', 'Quality Paddy Harvest & Seeds', 'నాణ్యమైన వరి ధాన్యం & విత్తనాలు', 4, true)
) AS v(image_url, caption_en, caption_te, sort_order, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.home_slides);

-- 3. Server-verified Admin Phone Check RPC (checks DB table authorized_admins)
CREATE OR REPLACE FUNCTION public.admin_phone_login(p_phone text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object('authorized', true, 'phone', phone, 'label', label)
      FROM public.authorized_admins
      WHERE phone = trim(p_phone) AND is_active = true
      LIMIT 1
    ),
    jsonb_build_object('authorized', false)
  );
$$;

GRANT EXECUTE ON FUNCTION public.admin_phone_login(text) TO anon, authenticated;

-- 4. Server-verified Slide Insert/Update RPC
CREATE OR REPLACE FUNCTION public.admin_add_slide(
  p_admin_phone text,
  p_image_url text,
  p_caption_en text DEFAULT '',
  p_caption_te text DEFAULT ''
)
RETURNS public.home_slides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slide public.home_slides%ROWTYPE;
BEGIN
  IF NOT (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.authorized_admins
      WHERE phone = trim(COALESCE(p_admin_phone, '')) AND is_active = true
    )
  ) THEN
    RAISE EXCEPTION 'Unauthorized admin access';
  END IF;

  INSERT INTO public.home_slides (image_url, caption_en, caption_te, sort_order, is_active)
  VALUES (
    trim(p_image_url),
    COALESCE(trim(p_caption_en), ''),
    COALESCE(trim(p_caption_te), ''),
    (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM public.home_slides),
    true
  )
  RETURNING * INTO v_slide;

  RETURN v_slide;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_add_slide(text, text, text, text) TO anon, authenticated;

-- 5. Server-verified Slide Delete RPC
CREATE OR REPLACE FUNCTION public.admin_delete_slide(
  p_admin_phone text,
  p_slide_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.authorized_admins
      WHERE phone = trim(COALESCE(p_admin_phone, '')) AND is_active = true
    )
  ) THEN
    RAISE EXCEPTION 'Unauthorized admin access';
  END IF;

  DELETE FROM public.home_slides WHERE id = p_slide_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_slide(text, uuid) TO anon, authenticated;

-- 6. Server-verified Admin Bookings Stats RPC (works both with Supabase Auth & DB-verified admin phone)
CREATE OR REPLACE FUNCTION public.admin_get_bookings(p_admin_phone text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.authorized_admins
      WHERE phone = trim(COALESCE(p_admin_phone, '')) AND is_active = true
    )
  ) THEN
    RAISE EXCEPTION 'Unauthorized admin access';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', b.id,
          'booking_code', b.booking_code,
          'service_id', b.service_id,
          'status', b.status,
          'created_at', b.created_at,
          'updated_at', b.updated_at,
          'service_slots', jsonb_build_object('slot_date', sl.slot_date)
        )
        ORDER BY b.created_at DESC
      )
      FROM public.bookings b
      LEFT JOIN public.service_slots sl ON sl.id = b.slot_id
    ),
    '[]'::jsonb
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_bookings(text) TO anon, authenticated;
