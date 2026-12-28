-- Shaligouraram FPO — Migration V5: Admin Edit Slide Caption & Cropped Image RPC
-- Run this in Supabase Dashboard -> SQL Editor.

CREATE OR REPLACE FUNCTION public.admin_update_slide(
  p_admin_phone text,
  p_slide_id uuid,
  p_caption_en text DEFAULT '',
  p_caption_te text DEFAULT '',
  p_image_url text DEFAULT NULL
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

  UPDATE public.home_slides
  SET
    caption_en = COALESCE(trim(p_caption_en), ''),
    caption_te = COALESCE(trim(p_caption_te), ''),
    image_url = COALESCE(NULLIF(trim(COALESCE(p_image_url, '')), ''), image_url)
  WHERE id = p_slide_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_slide(text, uuid, text, text, text) TO anon, authenticated;
