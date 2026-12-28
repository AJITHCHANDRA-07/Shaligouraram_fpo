-- Shaligouraram FPO — 01: Core Multi-Dealer Schema
-- Run this FIRST in Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone text UNIQUE NOT NULL,
  full_name text,
  village text,
  mandal text DEFAULT 'Shaligouraram',
  district text DEFAULT 'Nalgonda',
  land_acres numeric(6,2) CHECK (land_acres IS NULL OR land_acres >= 0),
  primary_crops text[] DEFAULT '{}',
  preferred_language text NOT NULL DEFAULT 'te' CHECK (preferred_language IN ('te', 'en')),
  role text NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'dealer', 'admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Dealers (Service Providers / Equipment Owners)
CREATE TABLE IF NOT EXISTS public.dealers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name_en text NOT NULL,
  business_name_te text NOT NULL,
  service_category text NOT NULL CHECK (
    service_category IN (
      'machinery',
      'drone',
      'sprayer_drip',
      'inputs',
      'soil_testing',
      'crop_advice',
      'produce_selling',
      'transport_storage'
    )
  ),
  phone text NOT NULL,
  village text,
  is_active boolean NOT NULL DEFAULT false, -- Activated by FPO Admin
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Dealer Drivers / Field Operators (Receive WhatsApp dispatch)
CREATE TABLE IF NOT EXISTS public.dealer_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dealer_id uuid NOT NULL REFERENCES public.dealers(id) ON DELETE CASCADE,
  driver_name text NOT NULL,
  whatsapp_phone text NOT NULL,
  vehicle_no text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Services (Linked to an activated dealer when dealer-operated)
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dealer_id uuid REFERENCES public.dealers(id) ON DELETE SET NULL,
  slug text UNIQUE NOT NULL,
  category text NOT NULL CHECK (
    category IN (
      'machinery',
      'drone',
      'sprayer_drip',
      'inputs',
      'soil_testing',
      'crop_advice',
      'produce_selling',
      'transport_storage'
    )
  ),
  name_en text NOT NULL,
  name_te text NOT NULL,
  description_en text NOT NULL,
  description_te text NOT NULL,
  price_inr numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
  unit_en text NOT NULL,
  unit_te text NOT NULL,
  required_docs_en text[] NOT NULL DEFAULT '{}',
  required_docs_te text[] NOT NULL DEFAULT '{}',
  image_url text,
  is_available boolean NOT NULL DEFAULT true,
  is_placeholder boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Service Slots (time-window capacity to prevent double-booking)
CREATE TABLE IF NOT EXISTS public.service_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  dealer_id uuid REFERENCES public.dealers(id) ON DELETE CASCADE,
  slot_date date NOT NULL,
  time_window text NOT NULL CHECK (time_window IN ('morning', 'afternoon', 'full_day')),
  label_en text NOT NULL,
  label_te text NOT NULL,
  max_capacity int NOT NULL DEFAULT 1 CHECK (max_capacity > 0),
  booked_count int NOT NULL DEFAULT 0 CHECK (booked_count >= 0 AND booked_count <= max_capacity),
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, slot_date, time_window)
);

-- 6. Bookings
CREATE SEQUENCE IF NOT EXISTS public.booking_code_seq START 101;

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text UNIQUE NOT NULL DEFAULT (
    'SG-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.booking_code_seq')::text, 5, '0')
  ),
  farmer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  dealer_id uuid REFERENCES public.dealers(id) ON DELETE SET NULL,
  assigned_driver_id uuid REFERENCES public.dealer_drivers(id) ON DELETE SET NULL,
  whatsapp_sent_at timestamptz,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  slot_id uuid NOT NULL REFERENCES public.service_slots(id) ON DELETE RESTRICT,
  quantity int NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 100),
  unit_price_snapshot numeric(10,2) NOT NULL DEFAULT 0,
  estimated_total numeric(10,2) NOT NULL DEFAULT 0,
  notes text,
  status text NOT NULL DEFAULT 'Requested' CHECK (
    status IN ('Requested', 'Approved', 'Rejected', 'Completed', 'Cancelled')
  ),
  rejection_reason text,
  reviewed_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Products and Crops
CREATE TABLE IF NOT EXISTS public.products_crops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('input_product', 'fpo_crop')),
  name_en text NOT NULL,
  name_te text NOT NULL,
  description_en text NOT NULL,
  description_te text NOT NULL,
  season_en text NOT NULL,
  season_te text NOT NULL,
  price_note_en text NOT NULL,
  price_note_te text NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  is_placeholder boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Farmer Stories
CREATE TABLE IF NOT EXISTS public.farmer_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_name_en text NOT NULL,
  farmer_name_te text NOT NULL,
  village_en text NOT NULL,
  village_te text NOT NULL,
  crop_en text NOT NULL,
  crop_te text NOT NULL,
  story_en text NOT NULL,
  story_te text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  is_placeholder boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Enquiries
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  phone text NOT NULL CHECK (char_length(trim(phone)) >= 10),
  village text,
  topic text NOT NULL,
  message text NOT NULL CHECK (char_length(trim(message)) >= 5),
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Resolved')),
  admin_reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Notices
CREATE TABLE IF NOT EXISTS public.notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en text NOT NULL,
  title_te text NOT NULL,
  body_en text NOT NULL,
  body_te text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'urgent')),
  is_published boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_dealers_owner ON public.dealers(owner_id);
CREATE INDEX IF NOT EXISTS idx_dealers_category ON public.dealers(service_category, is_active);
CREATE INDEX IF NOT EXISTS idx_drivers_dealer ON public.dealer_drivers(dealer_id);
CREATE INDEX IF NOT EXISTS idx_slots_service_date ON public.service_slots(service_id, slot_date);
CREATE INDEX IF NOT EXISTS idx_bookings_farmer ON public.bookings(farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_dealer ON public.bookings(dealer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_farmer ON public.enquiries(farmer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_published ON public.notices(is_published, published_at DESC);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_dealers_updated ON public.dealers;
CREATE TRIGGER trg_dealers_updated BEFORE UPDATE ON public.dealers
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_services_updated ON public.services;
CREATE TRIGGER trg_services_updated BEFORE UPDATE ON public.services
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated ON public.bookings;
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_enquiries_updated ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated BEFORE UPDATE ON public.enquiries
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
