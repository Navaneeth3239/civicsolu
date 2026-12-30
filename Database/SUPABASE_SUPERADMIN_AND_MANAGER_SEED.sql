-- ============================================================================
-- CivicSolu — One-Time Super Admin & Existing Apartment Manager Seed Script
-- Prerequisites:
--   1. Run SUPABASE_MIGRATION_MULTI_APARTMENT.sql (or full SUPABASE_SCRIPT.md)
--   2. In Supabase Dashboard -> Authentication -> Users, ensure these users exist
--      (with Auto Confirm User enabled):
--        - superadmin123@gmail.com  (Password: Superadmin123@)
--        - navaneeth3239@gmail.com  (Password: Navee3239@)
-- ============================================================================

BEGIN;

-- 1. Promote/Assign Super Admin (no apartment_id)
INSERT INTO public.profiles (id, email, full_name, phone, role, apartment_id, is_active)
SELECT
    u.id,
    lower(u.email),
    'CivicSolu Super Admin',
    '',
    'super_admin',
    NULL,
    true
FROM auth.users u
WHERE lower(u.email) = lower('superadmin123@gmail.com')
ON CONFLICT (id) DO UPDATE
SET role         = 'super_admin',
    apartment_id = NULL,
    is_active    = true,
    updated_at   = now();

DELETE FROM public.apartment_managers
WHERE user_id = (SELECT id FROM auth.users WHERE lower(email) = lower('superadmin123@gmail.com') LIMIT 1);

-- 2. Preserve/Approve existing Apartment Manager (navaneeth3239@gmail.com)
--    Links to the existing primary apartment (earliest created active apartment)
INSERT INTO public.profiles (id, email, full_name, phone, role, apartment_id, is_active)
SELECT
    u.id,
    lower(u.email),
    COALESCE(NULLIF(u.raw_user_meta_data->>'full_name', ''), 'Apartment Manager'),
    COALESCE(u.phone, ''),
    'apartment_manager',
    (SELECT id FROM public.apartments ORDER BY created_at ASC LIMIT 1),
    true
FROM auth.users u
WHERE lower(u.email) = lower('navaneeth3239@gmail.com')
ON CONFLICT (id) DO UPDATE
SET role         = 'apartment_manager',
    apartment_id = COALESCE(public.profiles.apartment_id, EXCLUDED.apartment_id),
    is_active    = true,
    updated_at   = now();

INSERT INTO public.apartment_managers (user_id, apartment_id, approval_status, approved_at)
SELECT
    p.id,
    p.apartment_id,
    'approved',
    now()
FROM public.profiles p
WHERE lower(p.email) = lower('navaneeth3239@gmail.com')
  AND p.apartment_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE
SET apartment_id    = EXCLUDED.apartment_id,
    approval_status = 'approved',
    approved_at     = COALESCE(public.apartment_managers.approved_at, now()),
    updated_at      = now();

COMMIT;
