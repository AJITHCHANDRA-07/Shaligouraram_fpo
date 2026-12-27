-- Shaligouraram FPO — 03: Atomic Booking, Cancellation & Dealer/Admin Dispatch RPCs
-- Run this THIRD in Supabase SQL Editor.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, phone, preferred_language, role)
  VALUES (NEW.id, COALESCE(NEW.phone, ''), 'te', 'farmer')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Atomic Create Booking RPC (assigns dealer_id from service & locks slot)
CREATE OR REPLACE FUNCTION public.create_booking(
  p_service_id uuid,
  p_slot_id uuid,
  p_quantity int,
  p_notes text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_service public.services%ROWTYPE;
  v_slot public.service_slots%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 100 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 100';
  END IF;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id AND is_available = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service is not available';
  END IF;

  SELECT * INTO v_slot
  FROM public.service_slots
  WHERE id = p_slot_id AND service_id = p_service_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected slot does not exist for this service';
  END IF;

  IF v_slot.is_blocked THEN
    RAISE EXCEPTION 'Selected slot is blocked';
  END IF;

  IF v_slot.slot_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Cannot book a past date';
  END IF;

  IF v_slot.booked_count + 1 > v_slot.max_capacity THEN
    RAISE EXCEPTION 'Slot is already full. Please choose another slot.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE farmer_id = v_user_id
      AND slot_id = p_slot_id
      AND status IN ('Requested', 'Approved')
  ) THEN
    RAISE EXCEPTION 'You already have an active booking for this slot';
  END IF;

  UPDATE public.service_slots
  SET booked_count = booked_count + 1
  WHERE id = p_slot_id;

  INSERT INTO public.bookings (
    farmer_id,
    dealer_id,
    service_id,
    slot_id,
    quantity,
    unit_price_snapshot,
    estimated_total,
    notes,
    status
  )
  VALUES (
    v_user_id,
    v_service.dealer_id,
    p_service_id,
    p_slot_id,
    p_quantity,
    v_service.price_inr,
    v_service.price_inr * p_quantity,
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    'Requested'
  )
  RETURNING * INTO v_booking;

  RETURN v_booking;
END;
$$;

-- 3. Farmer Cancel Booking RPC
CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_booking public.bookings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id AND farmer_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.status NOT IN ('Requested', 'Approved') THEN
    RAISE EXCEPTION 'Only Requested or Approved bookings can be cancelled';
  END IF;

  UPDATE public.bookings
  SET status = 'Cancelled'
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  UPDATE public.service_slots
  SET booked_count = GREATEST(0, booked_count - 1)
  WHERE id = v_booking.slot_id;

  RETURN v_booking;
END;
$$;

-- 4. Dealer or Admin Update Booking Status + Assign Driver + Track WhatsApp Dispatch
CREATE OR REPLACE FUNCTION public.admin_update_booking_status(
  p_booking_id uuid,
  p_status text,
  p_rejection_reason text DEFAULT NULL,
  p_driver_id uuid DEFAULT NULL,
  p_mark_whatsapp_sent boolean DEFAULT false
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_prev_status text;
BEGIN
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF NOT (public.is_admin() OR public.is_dealer_owner(v_booking.dealer_id)) THEN
    RAISE EXCEPTION 'Admin or owning dealer privileges required';
  END IF;

  IF p_status NOT IN ('Requested', 'Approved', 'Rejected', 'Completed', 'Cancelled') THEN
    RAISE EXCEPTION 'Invalid booking status';
  END IF;

  IF p_status = 'Rejected' AND char_length(trim(COALESCE(p_rejection_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Rejection reason is required';
  END IF;

  v_prev_status := v_booking.status;

  UPDATE public.bookings
  SET
    status = p_status,
    rejection_reason = CASE WHEN p_status = 'Rejected' THEN trim(p_rejection_reason) ELSE NULL END,
    assigned_driver_id = COALESCE(p_driver_id, assigned_driver_id),
    whatsapp_sent_at = CASE WHEN p_mark_whatsapp_sent THEN now() ELSE whatsapp_sent_at END,
    reviewed_by = auth.uid()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  IF v_prev_status IN ('Requested', 'Approved') AND p_status IN ('Rejected', 'Cancelled') THEN
    UPDATE public.service_slots
    SET booked_count = GREATEST(0, booked_count - 1)
    WHERE id = v_booking.slot_id;
  END IF;

  RETURN v_booking;
END;
$$;
