-- Shaligouraram FPO — Migration V2: Backend Dispatch Settings, Driver License/Aadhaar/Email, Auto-Slot Guest Booking
-- Run this in Supabase Dashboard -> SQL Editor.

-- 1. Backend App Settings (stores default dispatch WhatsApp & Email on the server)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_settings_admin_all" ON public.app_settings;
CREATE POLICY "app_settings_admin_all" ON public.app_settings
FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO public.app_settings (key, value) VALUES
  ('default_dispatch_whatsapp', '918074930313'),
  ('default_dispatch_email', 'ajithchandra752@gmail.com')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

-- 2. Extend dealer_drivers with license_no, aadhar_number, and email
ALTER TABLE public.dealer_drivers
  ADD COLUMN IF NOT EXISTS license_no text,
  ADD COLUMN IF NOT EXISTS aadhar_number text,
  ADD COLUMN IF NOT EXISTS email text;

-- 3. Extend bookings with mandatory farmer_phone, village, and land_acres (0.5 to 10.0), and allow no-login guest bookings
ALTER TABLE public.bookings
  ALTER COLUMN farmer_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS farmer_phone text,
  ADD COLUMN IF NOT EXISTS village text,
  ADD COLUMN IF NOT EXISTS land_acres numeric(4,1) CHECK (land_acres IS NULL OR (land_acres >= 0.5 AND land_acres <= 10.0));

-- 4. Drop old overloads and create create_booking RPC (supports any future date + guest booking + double-booking lock)
DROP FUNCTION IF EXISTS public.create_booking(uuid, uuid, int, text);
DROP FUNCTION IF EXISTS public.create_booking(uuid, uuid, int, text, text, text, numeric);

CREATE OR REPLACE FUNCTION public.create_booking(
  p_service_id uuid,
  p_slot_date date,
  p_time_window text,
  p_quantity int DEFAULT 1,
  p_notes text DEFAULT NULL,
  p_farmer_phone text DEFAULT NULL,
  p_village text DEFAULT NULL,
  p_land_acres numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_service public.services%ROWTYPE;
  v_slot public.service_slots%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_driver public.dealer_drivers%ROWTYPE;
  v_whatsapp text;
  v_email text;
  v_default_cap int;
  v_label_en text;
  v_label_te text;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 100 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 100';
  END IF;

  IF p_slot_date IS NULL OR p_slot_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Please select today or a future date';
  END IF;

  IF p_time_window NOT IN ('morning', 'afternoon', 'full_day') THEN
    RAISE EXCEPTION 'Invalid time window';
  END IF;

  IF char_length(trim(COALESCE(p_farmer_phone, ''))) < 10 THEN
    RAISE EXCEPTION 'Valid mobile number is required';
  END IF;

  IF char_length(trim(COALESCE(p_village, ''))) < 2 THEN
    RAISE EXCEPTION 'Village selection is required';
  END IF;

  IF p_land_acres IS NULL OR p_land_acres < 0.5 OR p_land_acres > 10.0 THEN
    RAISE EXCEPTION 'Land area must be between 0.5 and 10 acres';
  END IF;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id AND is_available = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service is not available';
  END IF;

  -- Ensure slot exists for the chosen date & window, then lock it
  v_default_cap := CASE WHEN v_service.category IN ('machinery', 'drone') THEN 1 ELSE 5 END;
  v_label_en := CASE WHEN p_time_window = 'morning' THEN 'Morning' WHEN p_time_window = 'afternoon' THEN 'Afternoon' ELSE 'Full Day' END;
  v_label_te := CASE WHEN p_time_window = 'morning' THEN 'ఉదయం' WHEN p_time_window = 'afternoon' THEN 'మధ్యాహ్నం' ELSE 'పూర్తి రోజు' END;

  INSERT INTO public.service_slots (
    service_id, dealer_id, slot_date, time_window, label_en, label_te, max_capacity
  )
  VALUES (
    p_service_id, v_service.dealer_id, p_slot_date, p_time_window, v_label_en, v_label_te, v_default_cap
  )
  ON CONFLICT (service_id, slot_date, time_window) DO NOTHING;

  SELECT * INTO v_slot
  FROM public.service_slots
  WHERE service_id = p_service_id AND slot_date = p_slot_date AND time_window = p_time_window
  FOR UPDATE;

  IF v_slot.is_blocked THEN
    RAISE EXCEPTION 'Selected date and time is blocked by staff';
  END IF;

  IF v_slot.booked_count + 1 > v_slot.max_capacity THEN
    RAISE EXCEPTION 'Selected slot is already full. Please choose another date or time.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE slot_id = v_slot.id
      AND status IN ('Requested', 'Approved')
      AND (
        (v_user_id IS NOT NULL AND farmer_id = v_user_id)
        OR farmer_phone = trim(p_farmer_phone)
      )
  ) THEN
    RAISE EXCEPTION 'You already have an active booking for this date and time';
  END IF;

  -- Pick an available driver for the service's dealer if present
  IF v_service.dealer_id IS NOT NULL THEN
    SELECT * INTO v_driver
    FROM public.dealer_drivers
    WHERE dealer_id = v_service.dealer_id AND is_available = true
    ORDER BY created_at ASC
    LIMIT 1;
  END IF;

  -- Fallback to backend app_settings
  SELECT value INTO v_whatsapp FROM public.app_settings WHERE key = 'default_dispatch_whatsapp';
  SELECT value INTO v_email FROM public.app_settings WHERE key = 'default_dispatch_email';

  IF v_driver.id IS NOT NULL AND char_length(trim(COALESCE(v_driver.whatsapp_phone, ''))) >= 10 THEN
    v_whatsapp := v_driver.whatsapp_phone;
  END IF;
  IF v_driver.id IS NOT NULL AND char_length(trim(COALESCE(v_driver.email, ''))) >= 5 THEN
    v_email := v_driver.email;
  END IF;

  UPDATE public.service_slots
  SET booked_count = booked_count + 1
  WHERE id = v_slot.id;

  INSERT INTO public.bookings (
    farmer_id,
    dealer_id,
    assigned_driver_id,
    service_id,
    slot_id,
    quantity,
    unit_price_snapshot,
    estimated_total,
    farmer_phone,
    village,
    land_acres,
    notes,
    status
  )
  VALUES (
    v_user_id,
    v_service.dealer_id,
    v_driver.id,
    p_service_id,
    v_slot.id,
    p_quantity,
    v_service.price_inr,
    v_service.price_inr * p_quantity,
    trim(p_farmer_phone),
    trim(p_village),
    p_land_acres,
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    'Requested'
  )
  RETURNING * INTO v_booking;

  RETURN jsonb_build_object(
    'booking', to_jsonb(v_booking),
    'dispatch_whatsapp', COALESCE(v_whatsapp, ''),
    'dispatch_email', COALESCE(v_email, '')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_booking(uuid, date, text, int, text, text, text, numeric) TO anon, authenticated;

-- 5. Public Booking Status Lookup RPC by booking_code (safe: returns only status & summary for that code)
CREATE OR REPLACE FUNCTION public.get_booking_status(p_booking_code text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'booking_code', b.booking_code,
    'status', b.status,
    'rejection_reason', b.rejection_reason,
    'service_en', s.name_en,
    'service_te', s.name_te,
    'slot_date', sl.slot_date,
    'village', b.village,
    'land_acres', b.land_acres,
    'notes', b.notes
  )
  FROM public.bookings b
  JOIN public.services s ON s.id = b.service_id
  JOIN public.service_slots sl ON sl.id = b.slot_id
  WHERE upper(b.booking_code) = upper(trim(p_booking_code))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_booking_status(text) TO anon, authenticated;
