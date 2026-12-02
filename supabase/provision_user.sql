-- ============================================================================
-- CivicSolu: Sync / Update Admin, Resident, and Service Provider Profiles
-- Safe to re-run (idempotent ON CONFLICT upserts).
-- ============================================================================

-- 1. Upsert server-managed profiles (Admin, Resident, Service Provider)
INSERT INTO public.profiles (id, email, full_name, phone, role, apartment_id, is_active)
VALUES
    (
        '33d0726e-df91-4a6e-972b-05e3437df509',
        'navaneeth3239@gmail.com',
        'Navaneeth Admin',
        '+919800000001',
        'admin',
        '11111111-1111-1111-1111-111111111111',
        true
    ),
    (
        '5b821f2c-8125-45be-a221-b7f81683aa66',
        'raghopathy0109@gmail.com',
        'Raghopathy',
        '+919800000002',
        'resident',
        '11111111-1111-1111-1111-111111111111',
        true
    ),
    (
        '0ca5bb7b-e7b8-40f4-a0ca-fdece7d480d4',
        'navaneeth001@gmail.com',
        'Navaneeth Technician',
        '+919800000003',
        'service_provider',
        '11111111-1111-1111-1111-111111111111',
        true
    )
ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone,
    role = EXCLUDED.role,
    apartment_id = EXCLUDED.apartment_id,
    is_active = true;

-- 2. Verify Resident Unit Membership (Block A - Unit A-101)
INSERT INTO public.residents (
    user_id, apartment_id, unit_id, verification_status, verified_by, verified_at
)
VALUES (
    '5b821f2c-8125-45be-a221-b7f81683aa66',
    '11111111-1111-1111-1111-111111111111',
    '33333333-3333-3333-3333-333333333301',
    'verified',
    '33d0726e-df91-4a6e-972b-05e3437df509',
    now()
)
ON CONFLICT (user_id) DO UPDATE SET
    apartment_id = EXCLUDED.apartment_id,
    unit_id = EXCLUDED.unit_id,
    verification_status = 'verified',
    verified_by = EXCLUDED.verified_by,
    verified_at = now();

-- 3. Approve Service Provider Account
INSERT INTO public.service_providers (
    user_id, apartment_id, approval_status, is_available, approved_by, approved_at
)
VALUES (
    '0ca5bb7b-e7b8-40f4-a0ca-fdece7d480d4',
    '11111111-1111-1111-1111-111111111111',
    'approved',
    true,
    '33d0726e-df91-4a6e-972b-05e3437df509',
    now()
)
ON CONFLICT (user_id) DO UPDATE SET
    apartment_id = EXCLUDED.apartment_id,
    approval_status = 'approved',
    is_available = true,
    approved_by = EXCLUDED.approved_by,
    approved_at = now();

-- 4. Assign Active Maintenance Categories to Service Provider
INSERT INTO public.provider_categories (provider_id, category_id)
SELECT '0ca5bb7b-e7b8-40f4-a0ca-fdece7d480d4', id
FROM public.categories
WHERE is_active = true
ON CONFLICT (provider_id, category_id) DO NOTHING;
