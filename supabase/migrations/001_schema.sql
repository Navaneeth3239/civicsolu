-- CivicSolu 001_schema.sql
-- Centralized PostgreSQL schema for CivicSolu apartment maintenance platform.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Domain enums
DO $$ BEGIN
    CREATE TYPE app_role AS ENUM ('resident', 'service_provider', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE verification_status AS ENUM ('pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE provider_approval_status AS ENUM ('pending', 'approved', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE complaint_priority AS ENUM ('low', 'medium', 'high', 'urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE complaint_status AS ENUM ('pending', 'accepted', 'in_progress', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE attachment_type AS ENUM ('issue_photo', 'completion_photo');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

-- Sequential complaint code generator (e.g. CS-2026-0001)
CREATE SEQUENCE IF NOT EXISTS public.complaint_code_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_complaint_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    seq_val bigint;
BEGIN
    IF NEW.complaint_code IS NULL OR btrim(NEW.complaint_code) = '' THEN
        seq_val := nextval('public.complaint_code_seq');
        NEW.complaint_code := 'CS-' || to_char(now() AT TIME ZONE 'UTC', 'YYYY') || '-' || lpad(seq_val::text, 4, '0');
    END IF;
    RETURN NEW;
END;
$$;

-- 1. Apartments hierarchy
CREATE TABLE IF NOT EXISTS public.apartments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    code text NOT NULL UNIQUE,
    address text NOT NULL,
    city text NOT NULL DEFAULT '',
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_apartments_updated_at
    BEFORE UPDATE ON public.apartments
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.blocks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (apartment_id, name),
    UNIQUE (apartment_id, id)
);

CREATE TABLE IF NOT EXISTS public.units (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    block_id uuid NOT NULL,
    unit_number text NOT NULL,
    floor text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_units_block_same_apt FOREIGN KEY (apartment_id, block_id)
        REFERENCES public.blocks(apartment_id, id) ON DELETE CASCADE,
    UNIQUE (block_id, unit_number),
    UNIQUE (apartment_id, id)
);

-- 2. Server-managed profiles (role & apartment membership are authoritative here)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL,
    full_name text NOT NULL,
    phone text NOT NULL DEFAULT '',
    role app_role NOT NULL,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE RESTRICT,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (apartment_id, id)
);

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_apartment_role ON public.profiles(apartment_id, role);

-- 3. Resident membership
CREATE TABLE IF NOT EXISTS public.residents (
    user_id uuid PRIMARY KEY,
    apartment_id uuid NOT NULL,
    unit_id uuid NOT NULL,
    verification_status verification_status NOT NULL DEFAULT 'pending',
    verified_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_residents_profile_same_apt FOREIGN KEY (apartment_id, user_id)
        REFERENCES public.profiles(apartment_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_residents_unit_same_apt FOREIGN KEY (apartment_id, unit_id)
        REFERENCES public.units(apartment_id, id) ON DELETE RESTRICT,
    UNIQUE (apartment_id, user_id)
);

CREATE TRIGGER trg_residents_updated_at
    BEFORE UPDATE ON public.residents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_residents_apartment_status ON public.residents(apartment_id, verification_status);

-- 4. Service Providers
CREATE TABLE IF NOT EXISTS public.service_providers (
    user_id uuid PRIMARY KEY,
    apartment_id uuid NOT NULL,
    approval_status provider_approval_status NOT NULL DEFAULT 'pending',
    is_available boolean NOT NULL DEFAULT true,
    approved_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_providers_profile_same_apt FOREIGN KEY (apartment_id, user_id)
        REFERENCES public.profiles(apartment_id, id) ON DELETE CASCADE,
    UNIQUE (apartment_id, user_id)
);

CREATE TRIGGER trg_providers_updated_at
    BEFORE UPDATE ON public.service_providers
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_providers_apartment_status ON public.service_providers(apartment_id, approval_status);

-- 5. Categories & provider eligibility
CREATE TABLE IF NOT EXISTS public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    name text NOT NULL UNIQUE,
    description text NOT NULL DEFAULT '',
    icon_name text NOT NULL DEFAULT 'Wrench',
    is_active boolean NOT NULL DEFAULT true,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.provider_categories (
    provider_id uuid NOT NULL REFERENCES public.service_providers(user_id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_provider_categories_cat ON public.provider_categories(category_id, provider_id);

-- 6. Complaints
CREATE TABLE IF NOT EXISTS public.complaints (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_code text NOT NULL UNIQUE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE RESTRICT,
    unit_id uuid NULL,
    resident_id uuid NOT NULL,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 4 AND 120),
    description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 8 AND 2000),
    location_label text NOT NULL CHECK (char_length(btrim(location_label)) BETWEEN 2 AND 160),
    priority complaint_priority NOT NULL DEFAULT 'medium',
    status complaint_status NOT NULL DEFAULT 'pending',
    assigned_provider_id uuid NULL,
    completion_notes text NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    accepted_at timestamptz NULL,
    started_at timestamptz NULL,
    completed_at timestamptz NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_complaints_resident_same_apt FOREIGN KEY (apartment_id, resident_id)
        REFERENCES public.residents(apartment_id, user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_complaints_unit_same_apt FOREIGN KEY (apartment_id, unit_id)
        REFERENCES public.units(apartment_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_complaints_provider_same_apt FOREIGN KEY (apartment_id, assigned_provider_id)
        REFERENCES public.service_providers(apartment_id, user_id) ON DELETE RESTRICT,
    CONSTRAINT chk_complaint_status_assignment CHECK (
        (status = 'pending' AND assigned_provider_id IS NULL)
        OR (status IN ('accepted', 'in_progress', 'completed') AND assigned_provider_id IS NOT NULL)
    )
);

CREATE TRIGGER trg_complaints_code
    BEFORE INSERT ON public.complaints
    FOR EACH ROW EXECUTE FUNCTION public.generate_complaint_code();

CREATE TRIGGER trg_complaints_updated_at
    BEFORE UPDATE ON public.complaints
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_complaints_apt_status_created
    ON public.complaints(apartment_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_resident_created
    ON public.complaints(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_provider_status
    ON public.complaints(assigned_provider_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_apt_cat_status
    ON public.complaints(apartment_id, category_id, status);

-- 7. Status History (Audit Trail)
CREATE TABLE IF NOT EXISTS public.status_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    old_status complaint_status NULL,
    new_status complaint_status NOT NULL,
    actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    actor_role app_role NOT NULL,
    remarks text NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_status_history_complaint_created
    ON public.status_history(complaint_id, created_at ASC);

-- 8. Attachments (Private Storage metadata)
CREATE TABLE IF NOT EXISTS public.attachments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    storage_path text NOT NULL UNIQUE,
    attachment_type attachment_type NOT NULL,
    mime_type text NOT NULL,
    byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attachments_complaint ON public.attachments(complaint_id);

-- 9. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    complaint_id uuid NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    event_type text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    is_read boolean NOT NULL DEFAULT false,
    read_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
    ON public.notifications(recipient_id, is_read, created_at DESC);

-- 10. Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    author_id uuid NOT NULL,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 140),
    content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 5 AND 3000),
    is_pinned boolean NOT NULL DEFAULT false,
    published_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_announcements_author_same_apt FOREIGN KEY (apartment_id, author_id)
        REFERENCES public.profiles(apartment_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_announcements_apt_published
    ON public.announcements(apartment_id, is_pinned DESC, published_at DESC);
