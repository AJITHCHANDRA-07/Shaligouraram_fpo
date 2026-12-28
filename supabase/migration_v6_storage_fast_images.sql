-- Shaligouraram FPO — Migration V6: Supabase Storage Bucket for Fast CDN Images
-- Run this in Supabase Dashboard -> SQL Editor.

-- 1. Create public Storage bucket 'fpo-images' with 5MB limit
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fpo-images',
  'fpo-images',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

-- 2. Public fast CDN read access for all images in 'fpo-images'
DROP POLICY IF EXISTS "fpo_images_public_read" ON storage.objects;
CREATE POLICY "fpo_images_public_read" ON storage.objects
FOR SELECT USING (bucket_id = 'fpo-images');

-- 3. Allow upload & delete in 'fpo-images' (used by Staff Admin)
DROP POLICY IF EXISTS "fpo_images_upload" ON storage.objects;
CREATE POLICY "fpo_images_upload" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'fpo-images');

DROP POLICY IF EXISTS "fpo_images_delete" ON storage.objects;
CREATE POLICY "fpo_images_delete" ON storage.objects
FOR DELETE USING (bucket_id = 'fpo-images');

-- 4. Enable Realtime sync on home_slides so adds/edits/deletes sync across all devices immediately
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'home_slides'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.home_slides;
  END IF;
END $$;
