-- ============================================================================
-- CivicSolu — Complete Idempotent Supabase Setup Script
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Domain Enums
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

-- 2. Trigger Helpers & Complaint Code Sequence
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

-- 3. Tables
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

DROP TRIGGER IF EXISTS trg_apartments_updated_at ON public.apartments;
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

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_apartment_role ON public.profiles(apartment_id, role);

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

DROP TRIGGER IF EXISTS trg_residents_updated_at ON public.residents;
CREATE TRIGGER trg_residents_updated_at
    BEFORE UPDATE ON public.residents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_residents_apartment_status ON public.residents(apartment_id, verification_status);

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

DROP TRIGGER IF EXISTS trg_providers_updated_at ON public.service_providers;
CREATE TRIGGER trg_providers_updated_at
    BEFORE UPDATE ON public.service_providers
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_providers_apartment_status ON public.service_providers(apartment_id, approval_status);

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

DROP TRIGGER IF EXISTS trg_complaints_code ON public.complaints;
CREATE TRIGGER trg_complaints_code
    BEFORE INSERT ON public.complaints
    FOR EACH ROW EXECUTE FUNCTION public.generate_complaint_code();

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON public.complaints;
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

-- 4. RLS Helper Functions & Transactional RPCs
CREATE OR REPLACE FUNCTION public.auth_apartment_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT apartment_id FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.auth_role()
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_eligible_provider(p_apartment_id uuid, p_category_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.service_providers sp
        JOIN public.profiles pr ON pr.id = sp.user_id
        JOIN public.provider_categories pc ON pc.provider_id = sp.user_id
        WHERE sp.user_id = auth.uid()
          AND pr.is_active = true
          AND pr.role = 'service_provider'
          AND sp.apartment_id = p_apartment_id
          AND sp.approval_status = 'approved'
          AND pc.category_id = p_category_id
    );
$$;

REVOKE ALL ON FUNCTION public.auth_apartment_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_eligible_provider(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_apartment_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_eligible_provider(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_complaint_with_history(
    p_resident_id uuid,
    p_category_id uuid,
    p_title text,
    p_description text,
    p_location_label text,
    p_priority complaint_priority DEFAULT 'medium'
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_resident public.residents%ROWTYPE;
    v_profile public.profiles%ROWTYPE;
    v_cat_active boolean;
    v_complaint public.complaints%ROWTYPE;
BEGIN
    SELECT * INTO v_profile FROM public.profiles WHERE id = p_resident_id AND is_active = true;
    IF NOT FOUND OR v_profile.role <> 'resident' THEN
        RAISE EXCEPTION 'FORBIDDEN: Active resident profile required' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_resident FROM public.residents WHERE user_id = p_resident_id;
    IF NOT FOUND OR v_resident.verification_status <> 'verified' THEN
        RAISE EXCEPTION 'FORBIDDEN: Verified resident membership required' USING ERRCODE = '42501';
    END IF;

    SELECT is_active INTO v_cat_active FROM public.categories WHERE id = p_category_id;
    IF NOT FOUND OR NOT v_cat_active THEN
        RAISE EXCEPTION 'INVALID_CATEGORY: Category is unavailable' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.complaints (
        apartment_id, unit_id, resident_id, category_id,
        title, description, location_label, priority, status
    ) VALUES (
        v_resident.apartment_id, v_resident.unit_id, v_resident.user_id, p_category_id,
        btrim(p_title), btrim(p_description), btrim(p_location_label), p_priority, 'pending'
    ) RETURNING * INTO v_complaint;

    INSERT INTO public.status_history (
        complaint_id, old_status, new_status, actor_id, actor_role, remarks
    ) VALUES (
        v_complaint.id, NULL, 'pending', p_resident_id, 'resident', 'Complaint submitted'
    );

    RETURN v_complaint;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_complaint(
    p_complaint_id uuid,
    p_provider_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile public.profiles%ROWTYPE;
    v_provider public.service_providers%ROWTYPE;
    v_existing public.complaints%ROWTYPE;
    v_updated public.complaints%ROWTYPE;
    v_eligible boolean;
BEGIN
    SELECT * INTO v_profile FROM public.profiles WHERE id = p_provider_id AND is_active = true;
    IF NOT FOUND OR v_profile.role <> 'service_provider' THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Active service provider account required');
    END IF;

    SELECT * INTO v_provider FROM public.service_providers WHERE user_id = p_provider_id;
    IF NOT FOUND OR v_provider.approval_status <> 'approved' THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Service provider approval required');
    END IF;

    SELECT * INTO v_existing FROM public.complaints WHERE id = p_complaint_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'not_found', 'reason', 'Complaint not found');
    END IF;

    IF v_existing.apartment_id <> v_provider.apartment_id THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Complaint belongs to a different apartment');
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.provider_categories
        WHERE provider_id = p_provider_id AND category_id = v_existing.category_id
    ) INTO v_eligible;

    IF NOT v_eligible THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Provider is not eligible for this category');
    END IF;

    UPDATE public.complaints
    SET status = 'accepted',
        assigned_provider_id = p_provider_id,
        accepted_at = now(),
        updated_at = now()
    WHERE id = p_complaint_id
      AND status = 'pending'
      AND assigned_provider_id IS NULL
    RETURNING * INTO v_updated;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'outcome', 'conflict',
            'reason', 'Complaint has already been accepted by another service provider'
        );
    END IF;

    INSERT INTO public.status_history (
        complaint_id, old_status, new_status, actor_id, actor_role, remarks
    ) VALUES (
        v_updated.id, 'pending', 'accepted', p_provider_id, 'service_provider',
        'Accepted by ' || v_profile.full_name
    );

    INSERT INTO public.notifications (
        recipient_id, apartment_id, complaint_id, event_type, title, message
    ) VALUES (
        v_updated.resident_id,
        v_updated.apartment_id,
        v_updated.id,
        'complaint_accepted',
        'Complaint Accepted',
        v_profile.full_name || ' accepted your request (' || v_updated.complaint_code || ').'
    );

    RETURN jsonb_build_object('outcome', 'ok', 'complaint', to_jsonb(v_updated));
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_complaint_status(
    p_complaint_id uuid,
    p_provider_id uuid,
    p_target_status complaint_status,
    p_remarks text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_profile public.profiles%ROWTYPE;
    v_existing public.complaints%ROWTYPE;
    v_updated public.complaints%ROWTYPE;
    v_expected_current complaint_status;
    v_notif_event text;
    v_notif_title text;
    v_notif_msg text;
BEGIN
    IF p_target_status NOT IN ('in_progress', 'completed') THEN
        RETURN jsonb_build_object('outcome', 'conflict', 'reason', 'Unsupported target status');
    END IF;

    v_expected_current := CASE
        WHEN p_target_status = 'in_progress' THEN 'accepted'::complaint_status
        ELSE 'in_progress'::complaint_status
    END;

    SELECT * INTO v_profile FROM public.profiles WHERE id = p_provider_id AND is_active = true;
    IF NOT FOUND OR v_profile.role <> 'service_provider' THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Active service provider account required');
    END IF;

    SELECT * INTO v_existing FROM public.complaints WHERE id = p_complaint_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'not_found', 'reason', 'Complaint not found');
    END IF;

    IF v_existing.assigned_provider_id IS DISTINCT FROM p_provider_id THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Only the assigned service provider can update this complaint');
    END IF;

    UPDATE public.complaints
    SET status = p_target_status,
        started_at = CASE WHEN p_target_status = 'in_progress' THEN now() ELSE started_at END,
        completed_at = CASE WHEN p_target_status = 'completed' THEN now() ELSE completed_at END,
        completion_notes = CASE
            WHEN p_target_status = 'completed' AND p_remarks IS NOT NULL THEN btrim(p_remarks)
            ELSE completion_notes
        END,
        updated_at = now()
    WHERE id = p_complaint_id
      AND assigned_provider_id = p_provider_id
      AND status = v_expected_current
    RETURNING * INTO v_updated;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'outcome', 'conflict',
            'reason', 'Invalid status transition from current complaint state'
        );
    END IF;

    INSERT INTO public.status_history (
        complaint_id, old_status, new_status, actor_id, actor_role, remarks
    ) VALUES (
        v_updated.id,
        v_expected_current,
        p_target_status,
        p_provider_id,
        'service_provider',
        NULLIF(btrim(COALESCE(p_remarks, '')), '')
    );

    IF p_target_status = 'in_progress' THEN
        v_notif_event := 'complaint_in_progress';
        v_notif_title := 'Work Started';
        v_notif_msg := v_profile.full_name || ' started work on ' || v_updated.complaint_code || '.';
    ELSE
        v_notif_event := 'complaint_completed';
        v_notif_title := 'Complaint Completed';
        v_notif_msg := v_profile.full_name || ' marked ' || v_updated.complaint_code || ' as completed.';
    END IF;

    INSERT INTO public.notifications (
        recipient_id, apartment_id, complaint_id, event_type, title, message
    ) VALUES (
        v_updated.resident_id,
        v_updated.apartment_id,
        v_updated.id,
        v_notif_event,
        v_notif_title,
        v_notif_msg
    );

    RETURN jsonb_build_object('outcome', 'ok', 'complaint', to_jsonb(v_updated));
END;
$$;

REVOKE ALL ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, complaint_priority) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_complaint(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_complaint_status(uuid, uuid, complaint_status, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, complaint_priority) TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_complaint(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.transition_complaint_status(uuid, uuid, complaint_status, text) TO service_role;

-- 5. Enable Row Level Security
ALTER TABLE public.apartments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS apartments_select_scoped ON public.apartments;
CREATE POLICY apartments_select_scoped ON public.apartments
    FOR SELECT TO authenticated
    USING (id = public.auth_apartment_id());

DROP POLICY IF EXISTS blocks_select_scoped ON public.blocks;
CREATE POLICY blocks_select_scoped ON public.blocks
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

DROP POLICY IF EXISTS units_select_scoped ON public.units;
CREATE POLICY units_select_scoped ON public.units
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

DROP POLICY IF EXISTS categories_select_active ON public.categories;
CREATE POLICY categories_select_active ON public.categories
    FOR SELECT TO authenticated
    USING (is_active = true OR public.auth_role() = 'admin');

DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

DROP POLICY IF EXISTS residents_select_own_or_admin ON public.residents;
CREATE POLICY residents_select_own_or_admin ON public.residents
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

DROP POLICY IF EXISTS providers_select_own_or_admin ON public.service_providers;
CREATE POLICY providers_select_own_or_admin ON public.service_providers
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

DROP POLICY IF EXISTS provider_categories_select_own_or_admin ON public.provider_categories;
CREATE POLICY provider_categories_select_own_or_admin ON public.provider_categories
    FOR SELECT TO authenticated
    USING (
        provider_id = auth.uid()
        OR (
            public.auth_role() = 'admin'
            AND EXISTS (
                SELECT 1 FROM public.service_providers sp
                WHERE sp.user_id = provider_categories.provider_id
                  AND sp.apartment_id = public.auth_apartment_id()
            )
        )
    );

DROP POLICY IF EXISTS complaints_select_resident ON public.complaints;
CREATE POLICY complaints_select_resident ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.auth_role() = 'resident'
        AND apartment_id = public.auth_apartment_id()
        AND resident_id = auth.uid()
    );

DROP POLICY IF EXISTS complaints_select_provider ON public.complaints;
CREATE POLICY complaints_select_provider ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.auth_role() = 'service_provider'
        AND apartment_id = public.auth_apartment_id()
        AND (
            assigned_provider_id = auth.uid()
            OR (status = 'pending' AND public.is_eligible_provider(apartment_id, category_id))
        )
    );

DROP POLICY IF EXISTS complaints_select_admin ON public.complaints;
CREATE POLICY complaints_select_admin ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.auth_role() = 'admin'
        AND apartment_id = public.auth_apartment_id()
    );

DROP POLICY IF EXISTS status_history_select_authorized ON public.status_history;
CREATE POLICY status_history_select_authorized ON public.status_history
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.complaints c
            WHERE c.id = status_history.complaint_id
              AND (
                  c.resident_id = auth.uid()
                  OR c.assigned_provider_id = auth.uid()
                  OR (public.auth_role() = 'admin' AND c.apartment_id = public.auth_apartment_id())
              )
        )
    );

DROP POLICY IF EXISTS attachments_select_authorized ON public.attachments;
CREATE POLICY attachments_select_authorized ON public.attachments
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.complaints c
            WHERE c.id = attachments.complaint_id
              AND (
                  c.resident_id = auth.uid()
                  OR c.assigned_provider_id = auth.uid()
                  OR (public.auth_role() = 'admin' AND c.apartment_id = public.auth_apartment_id())
              )
        )
    );

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_own_read ON public.notifications;
CREATE POLICY notifications_update_own_read ON public.notifications
    FOR UPDATE TO authenticated
    USING (recipient_id = auth.uid())
    WITH CHECK (recipient_id = auth.uid());

DROP POLICY IF EXISTS announcements_select_scoped ON public.announcements;
CREATE POLICY announcements_select_scoped ON public.announcements
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

-- 6. Private Storage Bucket & Realtime
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'complaint-attachments',
    'complaint-attachments',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
        EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
        EXCEPTION WHEN duplicate_object THEN NULL; END;
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
        EXCEPTION WHEN duplicate_object THEN NULL; END;
    END IF;
END $$;

-- 7. Seed Sample Apartment, Blocks, Units & Categories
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

INSERT INTO public.blocks (id, apartment_id, name) VALUES
    ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', 'Block A'),
    ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Block B')
ON CONFLICT (apartment_id, name) DO NOTHING;

INSERT INTO public.units (id, apartment_id, block_id, unit_number, floor) VALUES
    ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-101', '1st Floor'),
    ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-102', '1st Floor'),
    ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-201', '2nd Floor'),
    ('33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-202', '2nd Floor')
ON CONFLICT (block_id, unit_number) DO NOTHING;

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

-- 8. Provision navaneeth3239@gmail.com (Admin by default)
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
