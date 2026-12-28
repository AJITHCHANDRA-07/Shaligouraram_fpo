-- Add +916281249400 to authorized_admins (Admin access only)
-- Run in Supabase Dashboard -> SQL Editor

INSERT INTO public.authorized_admins (phone, label, is_active)
VALUES ('+916281249400', 'FPO Admin (6281249400)', true)
ON CONFLICT (phone) DO UPDATE SET is_active = true;

-- Ensure this number is NOT registered as a farmer/dealer profile
DELETE FROM public.profiles WHERE phone IN ('+916281249400', '916281249400', '6281249400');
