-- CivicSolu synthetic development seed data
-- Safe to re-run (idempotent inserts).

-- 1. Sample Apartment Complex
INSERT INTO public.apartments (id, name, code, address, city, is_active)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'CivicSolu Heights',
    'CS-HEIGHTS-01',
    '42 Civic Park Avenue',
    'Bengaluru',
    true
)
ON CONFLICT (code) DO NOTHING;

-- 2. Blocks
INSERT INTO public.blocks (id, apartment_id, name) VALUES
    ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', 'Block A'),
    ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Block B')
ON CONFLICT (apartment_id, name) DO NOTHING;

-- 3. Units
INSERT INTO public.units (id, apartment_id, block_id, unit_number, floor) VALUES
    ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-101', '1st Floor'),
    ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-102', '1st Floor'),
    ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-201', '2nd Floor'),
    ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-202', '2nd Floor')
ON CONFLICT (block_id, unit_number) DO NOTHING;

-- 4. Maintenance Categories
INSERT INTO public.categories (id, slug, name, description, icon_name, is_active, sort_order) VALUES
    ('44444444-4444-4444-4444-444444444401', 'plumbing', 'Plumbing', 'Leaks, pipe bursts, drainage, and water pressure issues', 'Droplets', true, 1),
    ('44444444-4444-4444-4444-444444444402', 'electrical', 'Electrical', 'Power outages, switchgear, corridor lights, and wiring faults', 'Zap', true, 2),
    ('44444444-4444-4444-4444-444444444403', 'carpentry', 'Carpentry', 'Doors, locks, hinges, cabinets, and structural woodwork', 'Hammer', true, 3),
    ('44444444-4444-4444-4444-444444444404', 'housekeeping', 'Housekeeping', 'Common area sanitation, waste collection, and deep cleaning', 'Sparkles', true, 4),
    ('44444444-4444-4444-4444-444444444405', 'elevator', 'Elevator & Lift', 'Lift malfunctions, door sensors, and emergency intercom checks', 'ArrowUpDown', true, 5),
    ('44444444-4444-4444-4444-444444444406', 'security', 'Security & Intercom', 'Gate access, CCTV cameras, and apartment intercom units', 'ShieldCheck', true, 6),
    ('44444444-4444-4444-4444-444444444407', 'hvac', 'HVAC & Cooling', 'Ventilation, exhaust fans, and central cooling maintenance', 'Wind', true, 7),
    ('44444444-4444-4444-4444-444444444408', 'general', 'General Maintenance', 'Painting, masonry touch-ups, and miscellaneous facility repairs', 'Wrench', true, 8)
ON CONFLICT (slug) DO NOTHING;
