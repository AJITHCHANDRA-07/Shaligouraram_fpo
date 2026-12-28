-- Shaligouraram FPO — Migration V4: Admin Dealer Approvals RPCs
-- Run this in Supabase Dashboard -> SQL Editor.

-- 1. List all dealers (pending + active) with owner profile details
CREATE OR REPLACE FUNCTION public.admin_get_dealers(p_admin_phone text)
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
        to_jsonb(d) || jsonb_build_object(
          'owner_name', p.full_name,
          'owner_phone', p.phone,
          'owner_role', p.role
        )
        ORDER BY d.is_active ASC, d.created_at DESC
      )
      FROM public.dealers d
      LEFT JOIN public.profiles p ON p.id = d.owner_id
    ),
    '[]'::jsonb
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_dealers(text) TO anon, authenticated;

-- 2. Approve & Activate a dealer (grants dealer dashboard access)
CREATE OR REPLACE FUNCTION public.admin_approve_dealer(
  p_admin_phone text,
  p_dealer_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner_id uuid;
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

  UPDATE public.dealers
  SET is_active = true
  WHERE id = p_dealer_id
  RETURNING owner_id INTO v_owner_id;

  IF v_owner_id IS NOT NULL THEN
    UPDATE public.profiles
    SET role = 'dealer'
    WHERE id = v_owner_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_approve_dealer(text, uuid) TO anon, authenticated;

-- 3. Reject / Toggle dealer status
CREATE OR REPLACE FUNCTION public.admin_reject_dealer(
  p_admin_phone text,
  p_dealer_id uuid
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

  DELETE FROM public.dealers WHERE id = p_dealer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_reject_dealer(text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_dealer_active(
  p_admin_phone text,
  p_dealer_id uuid,
  p_is_active boolean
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

  UPDATE public.dealers
  SET is_active = p_is_active
  WHERE id = p_dealer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_toggle_dealer_active(text, uuid, boolean) TO anon, authenticated;
