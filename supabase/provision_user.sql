-- CivicSolu: Provision authenticated user into public.profiles
-- Run this in Supabase SQL Editor AFTER running:
--   1. supabase/migrations/001_schema.sql
--   2. supabase/migrations/002_functions_and_rls.sql
--   3. supabase/seed.sql
--
-- Auth user created for navaneeth3239@gmail.com:
--   UUID: 33d0726e-df91-4a6e-972b-05e3437df509
--
-- Choose ONE role below for navaneeth3239@gmail.com (default: admin for Website Console).
-- To also test Resident & Service Provider mobile logins, create two extra users in
-- Supabase Auth -> Users and insert their UUIDs into the Resident / Provider blocks below.

INSERT INTO public.profiles (id, email, full_name, phone, role, apartment_id, is_active)
VALUES (
    '33d0726e-df91-4a6e-972b-05e3437df509',
    'navaneeth3239@gmail.com',
    'Navaneeth Admin',
    '+919800000001',
    'admin',
    '11111111-1111-1111-1111-111111111111',
    true
)
ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    apartment_id = EXCLUDED.apartment_id,
    is_active = true;

-- OPTIONAL: To make navaneeth3239@gmail.com a verified RESIDENT instead of admin,
-- replace 'admin' above with 'resident' and run:
-- INSERT INTO public.residents (user_id, apartment_id, unit_id, verification_status, verified_at)
-- VALUES (
--     '33d0726e-df91-4a6e-972b-05e3437df509',
--     '11111111-1111-1111-1111-111111111111',
--     '33333333-3333-3333-3333-333333333301',
--     'verified',
--     now()
-- )
-- ON CONFLICT (user_id) DO NOTHING;

-- OPTIONAL: To make navaneeth3239@gmail.com an approved SERVICE PROVIDER instead,
-- replace 'admin' above with 'service_provider' and run:
-- INSERT INTO public.service_providers (user_id, apartment_id, approval_status, is_available, approved_at)
-- VALUES (
--     '33d0726e-df91-4a6e-972b-05e3437df509',
--     '11111111-1111-1111-1111-111111111111',
--     'approved',
--     true,
--     now()
-- )
-- ON CONFLICT (user_id) DO NOTHING;
-- INSERT INTO public.provider_categories (provider_id, category_id) VALUES
--     ('33d0726e-df91-4a6e-972b-05e3437df509', '44444444-4444-4444-4444-444444444401'),
--     ('33d0726e-df91-4a6e-972b-05e3437df509', '44444444-4444-4444-4444-444444444402')
-- ON CONFLICT DO NOTHING;
