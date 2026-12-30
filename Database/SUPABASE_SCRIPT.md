Ran search backend and frontends for schema usage · Exited with code 1
Ran list backend files and Supabase table calls
Analyzed Instruction.md:L1-120
Analyzed store.py:L230-320
Analyzed store.py:L321-620
Ran find RPC and realtime references across codebase
Analyzed store.py:L621-1050
Analyzed store.py:L1051-1450
Analyzed store.py:L1451-1623
Analyzed common.py:L1-67
Analyzed useRealtimeSync.ts:L1-52
Analyzed useRealtimeSync.ts:L1-68
Analyzed in_memory_store.py:L1-150
Analyzed complaints.py:L1-108
Analyzed in_memory_store.py:L250-450
Analyzed auth.py:L1-67
Analyzed admin.py:L1-148
Analyzed in_memory_store.py:L451-530
Ran check default service categories in frontends
Analyzed LandingPage.tsx:L20-42
Analyzed config.py:L1-40

Here is the complete **PostgreSQL / Supabase SQL script** to rebuild the entire CivicSolu database from scratch, matching all tables, named foreign keys, RPC functions, RLS policies, Realtime subscriptions, storage bucket, and categories used by [store.py](file:///d:/Web%20desisning/Final%20yer%20project/backend/app/core/store.py) and [LandingPage.tsx](file:///d:/Web%20desisning/Final%20yer%20project/main-website/src/pages/LandingPage.tsx).

Run **Part 1** in the **Supabase Dashboard → SQL Editor → New query**:

---

### Part 1: Full Database Schema, RPC Functions, RLS, Realtime, Storage & Seed Data

```sql
-- ============================================================================
-- CivicSolu — Full Supabase PostgreSQL Schema Rebuild Script
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Tables & Apartment Hierarchy
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.apartments (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL,
    code        text NOT NULL UNIQUE,
    address     text NOT NULL DEFAULT '',
    city        text NOT NULL DEFAULT '',
    is_active   boolean NOT NULL DEFAULT true,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.blocks (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    name         text NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (apartment_id, name),
    UNIQUE (id, apartment_id)
);

CREATE TABLE IF NOT EXISTS public.units (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    block_id     uuid NOT NULL,
    unit_number  text NOT NULL,
    floor        text NOT NULL DEFAULT '',
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (block_id, unit_number),
    UNIQUE (id, apartment_id),
    CONSTRAINT fk_units_block_same_apt
        FOREIGN KEY (block_id, apartment_id)
        REFERENCES public.blocks(id, apartment_id)
        ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 2. User Profiles & Role-Specific Membership Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id           uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email        text NOT NULL UNIQUE,
    full_name    text NOT NULL,
    phone        text NOT NULL DEFAULT '',
    role         text NOT NULL CHECK (role IN ('resident', 'service_provider', 'apartment_manager', 'super_admin')),
    apartment_id uuid REFERENCES public.apartments(id) ON DELETE RESTRICT,
    is_active    boolean NOT NULL DEFAULT true,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, apartment_id),
    CONSTRAINT chk_profiles_apartment_for_role CHECK (
        (role = 'super_admin' AND apartment_id IS NULL)
        OR (role <> 'super_admin' AND apartment_id IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS public.apartment_managers (
    user_id         uuid PRIMARY KEY,
    apartment_id    uuid NOT NULL,
    approval_status text NOT NULL DEFAULT 'pending'
                    CHECK (approval_status IN ('pending', 'approved', 'rejected', 'suspended')),
    approved_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at     timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_managers_profile_same_apt
        FOREIGN KEY (user_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_one_approved_manager_per_apartment
    ON public.apartment_managers (apartment_id)
    WHERE approval_status = 'approved';

CREATE TABLE IF NOT EXISTS public.residents (
    user_id             uuid PRIMARY KEY,
    apartment_id        uuid NOT NULL,
    unit_id             uuid NOT NULL,
    verification_status text NOT NULL DEFAULT 'pending'
                        CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verified_by         uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at         timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_residents_profile_same_apt
        FOREIGN KEY (user_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_residents_unit_same_apt
        FOREIGN KEY (unit_id, apartment_id)
        REFERENCES public.units(id, apartment_id)
        ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.service_providers (
    user_id         uuid PRIMARY KEY,
    apartment_id    uuid NOT NULL,
    approval_status text NOT NULL DEFAULT 'pending'
                    CHECK (approval_status IN ('pending', 'approved', 'suspended')),
    is_available    boolean NOT NULL DEFAULT true,
    approved_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at     timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_providers_profile_same_apt
        FOREIGN KEY (user_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 3. Service Categories & Provider Eligibility Mapping
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug        text NOT NULL UNIQUE,
    name        text NOT NULL UNIQUE,
    description text NOT NULL DEFAULT '',
    icon_name   text NOT NULL DEFAULT 'Wrench',
    is_active   boolean NOT NULL DEFAULT true,
    sort_order  integer NOT NULL DEFAULT 100,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.provider_categories (
    provider_id uuid NOT NULL REFERENCES public.service_providers(user_id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider_id, category_id)
);

-- ----------------------------------------------------------------------------
-- 4. Complaints, Status History, Attachments, Feedback, Notifications, Announcements
-- ----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.complaint_code_seq START 1;

CREATE TABLE IF NOT EXISTS public.complaints (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_code       text NOT NULL UNIQUE,
    apartment_id         uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    unit_id              uuid REFERENCES public.units(id) ON DELETE SET NULL,
    resident_id          uuid NOT NULL,
    category_id          uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    title                text NOT NULL,
    description          text NOT NULL,
    location_label       text NOT NULL,
    priority             text NOT NULL DEFAULT 'medium'
                         CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status               text NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed')),
    assigned_provider_id uuid,
    completion_notes      text,
    me_too_count          integer NOT NULL DEFAULT 0,
    resident_confirmed_at timestamptz,
    reopen_count          integer NOT NULL DEFAULT 0,
    last_reopened_at      timestamptz,
    escalated_at          timestamptz,
    is_preventive         boolean NOT NULL DEFAULT false,
    schedule_id           uuid,
    created_at            timestamptz NOT NULL DEFAULT now(),
    accepted_at          timestamptz,
    started_at           timestamptz,
    completed_at         timestamptz,
    updated_at           timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT fk_complaints_resident_same_apt
        FOREIGN KEY (resident_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_complaints_provider_same_apt
        FOREIGN KEY (assigned_provider_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE SET NULL,
    CONSTRAINT chk_complaints_assignment_consistency
        CHECK (
            (status = 'pending' AND assigned_provider_id IS NULL)
            OR (status IN ('accepted', 'in_progress', 'completed') AND assigned_provider_id IS NOT NULL)
        )
);

CREATE TABLE IF NOT EXISTS public.status_history (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    old_status   text CHECK (old_status IS NULL OR old_status IN ('pending', 'accepted', 'in_progress', 'completed')),
    new_status   text NOT NULL CHECK (new_status IN ('pending', 'accepted', 'in_progress', 'completed')),
    actor_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    actor_role   text NOT NULL CHECK (actor_role IN ('resident', 'service_provider', 'apartment_manager', 'super_admin')),
    remarks      text,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attachments (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id    uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    uploaded_by     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    storage_path    text NOT NULL UNIQUE,
    attachment_type text NOT NULL CHECK (attachment_type IN ('issue_photo', 'completion_photo')),
    mime_type       text NOT NULL,
    byte_size       integer NOT NULL CHECK (byte_size > 0),
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    complaint_id uuid REFERENCES public.complaints(id) ON DELETE CASCADE,
    event_type   text NOT NULL,
    title        text NOT NULL,
    message      text NOT NULL,
    is_read      boolean NOT NULL DEFAULT false,
    read_at      timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcements (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    author_id    uuid NOT NULL,
    title        text NOT NULL,
    content      text NOT NULL,
    is_pinned    boolean NOT NULL DEFAULT false,
    published_at timestamptz NOT NULL DEFAULT now(),
    expires_at   timestamptz,
    CONSTRAINT fk_announcements_author_same_apt
        FOREIGN KEY (author_id, apartment_id)
        REFERENCES public.profiles(id, apartment_id)
        ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.complaint_feedback (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL UNIQUE REFERENCES public.complaints(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    resident_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    provider_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    rating       smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment      text NOT NULL DEFAULT '',
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.complaint_me_too (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (complaint_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.preventive_schedules (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_id   uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    category_id    uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    title          text NOT NULL,
    description    text NOT NULL DEFAULT '',
    location_label text NOT NULL,
    priority       text NOT NULL DEFAULT 'medium'
                   CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    frequency      text NOT NULL
                   CHECK (frequency IN ('weekly', 'monthly', 'quarterly', 'yearly', 'custom')),
    interval_days  integer NOT NULL DEFAULT 30 CHECK (interval_days > 0),
    next_run_at    timestamptz NOT NULL,
    last_run_at    timestamptz,
    is_active      boolean NOT NULL DEFAULT true,
    created_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.device_push_tokens (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    token        text NOT NULL,
    platform     text NOT NULL DEFAULT 'android',
    device_label text NOT NULL DEFAULT '',
    is_active    boolean NOT NULL DEFAULT true,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, token)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_email  text NOT NULL DEFAULT '',
    actor_role   text NOT NULL,
    apartment_id uuid REFERENCES public.apartments(id) ON DELETE SET NULL,
    action       text NOT NULL,
    target_type  text NOT NULL DEFAULT '',
    target_id    text NOT NULL DEFAULT '',
    details      jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at   timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_apt_role ON public.profiles(apartment_id, role);
CREATE INDEX IF NOT EXISTS idx_units_apt_block ON public.units(apartment_id, block_id);
CREATE INDEX IF NOT EXISTS idx_residents_apt_status ON public.residents(apartment_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_providers_apt_status ON public.service_providers(apartment_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_complaints_apt_status ON public.complaints(apartment_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_resident ON public.complaints(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_provider ON public.complaints(assigned_provider_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_status_history_complaint ON public.status_history(complaint_id, created_at);
CREATE INDEX IF NOT EXISTS idx_attachments_complaint ON public.attachments(complaint_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_apt ON public.announcements(apartment_id, is_pinned DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_provider ON public.complaint_feedback(provider_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_managers_apt_status ON public.apartment_managers(apartment_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_me_too_complaint ON public.complaint_me_too(complaint_id);
CREATE INDEX IF NOT EXISTS idx_me_too_user ON public.complaint_me_too(user_id);
CREATE INDEX IF NOT EXISTS idx_schedules_apt_active ON public.preventive_schedules(apartment_id, is_active, next_run_at);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.device_push_tokens(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_audit_logs_apt ON public.audit_logs(apartment_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. Transactional RPC Functions (used by FastAPI backend)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_complaint_with_history(
    p_resident_id    uuid,
    p_category_id    uuid,
    p_title          text,
    p_description    text,
    p_location_label text,
    p_priority       text DEFAULT 'medium'
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_prof      public.profiles%ROWTYPE;
    v_res       public.residents%ROWTYPE;
    v_cat_ok    boolean;
    v_seq       bigint;
    v_code      text;
    v_now       timestamptz := now();
    v_complaint public.complaints%ROWTYPE;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.categories
        WHERE id = p_category_id AND is_active = true
    ) INTO v_cat_ok;

    IF NOT v_cat_ok THEN
        RAISE EXCEPTION 'INVALID_CATEGORY';
    END IF;

    SELECT * INTO v_prof
    FROM public.profiles
    WHERE id = p_resident_id AND role = 'resident' AND is_active = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    SELECT * INTO v_res
    FROM public.residents
    WHERE user_id = p_resident_id AND verification_status = 'verified';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    v_seq := nextval('public.complaint_code_seq');
    v_code := format('CS-%s-%s', to_char(v_now AT TIME ZONE 'UTC', 'YYYY'), lpad(v_seq::text, 4, '0'));

    INSERT INTO public.complaints (
        complaint_code,
        apartment_id,
        unit_id,
        resident_id,
        category_id,
        title,
        description,
        location_label,
        priority,
        status,
        created_at,
        updated_at
    )
    VALUES (
        v_code,
        v_prof.apartment_id,
        v_res.unit_id,
        p_resident_id,
        p_category_id,
        btrim(p_title),
        btrim(p_description),
        btrim(p_location_label),
        COALESCE(NULLIF(btrim(p_priority), ''), 'medium'),
        'pending',
        v_now,
        v_now
    )
    RETURNING * INTO v_complaint;

    INSERT INTO public.status_history (
        complaint_id,
        old_status,
        new_status,
        actor_id,
        actor_role,
        remarks,
        created_at
    )
    VALUES (
        v_complaint.id,
        NULL,
        'pending',
        p_resident_id,
        'resident',
        'Complaint submitted',
        v_now
    );

    RETURN v_complaint;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_complaint(
    p_complaint_id uuid,
    p_provider_id  uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_comp     public.complaints%ROWTYPE;
    v_prof     public.profiles%ROWTYPE;
    v_prov     public.service_providers%ROWTYPE;
    v_eligible boolean;
    v_now      timestamptz := now();
BEGIN
    SELECT * INTO v_comp
    FROM public.complaints
    WHERE id = p_complaint_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'not_found', 'reason', 'Complaint not found');
    END IF;

    SELECT * INTO v_prof
    FROM public.profiles
    WHERE id = p_provider_id AND role = 'service_provider' AND is_active = true;

    SELECT * INTO v_prov
    FROM public.service_providers
    WHERE user_id = p_provider_id AND approval_status = 'approved';

    IF NOT FOUND OR v_prof.id IS NULL THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Approved service provider account required');
    END IF;

    IF v_comp.apartment_id <> v_prof.apartment_id THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Complaint belongs to a different apartment');
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.provider_categories
        WHERE provider_id = p_provider_id AND category_id = v_comp.category_id
    ) INTO v_eligible;

    IF NOT v_eligible THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Provider is not eligible for this category');
    END IF;

    IF v_comp.status <> 'pending' OR v_comp.assigned_provider_id IS NOT NULL THEN
        RETURN jsonb_build_object('outcome', 'conflict', 'reason', 'Complaint has already been accepted by another service provider');
    END IF;

    UPDATE public.complaints
    SET status = 'accepted',
        assigned_provider_id = p_provider_id,
        accepted_at = v_now,
        updated_at = v_now
    WHERE id = p_complaint_id
    RETURNING * INTO v_comp;

    INSERT INTO public.status_history (
        complaint_id,
        old_status,
        new_status,
        actor_id,
        actor_role,
        remarks,
        created_at
    )
    VALUES (
        p_complaint_id,
        'pending',
        'accepted',
        p_provider_id,
        'service_provider',
        'Accepted by ' || v_prof.full_name,
        v_now
    );

    INSERT INTO public.notifications (
        recipient_id,
        apartment_id,
        complaint_id,
        event_type,
        title,
        message,
        created_at
    )
    VALUES (
        v_comp.resident_id,
        v_comp.apartment_id,
        p_complaint_id,
        'complaint_accepted',
        'Complaint Accepted',
        format('%s accepted your request (%s).', v_prof.full_name, v_comp.complaint_code),
        v_now
    );

    RETURN jsonb_build_object('outcome', 'ok', 'complaint', to_jsonb(v_comp));
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_complaint_status(
    p_complaint_id  uuid,
    p_provider_id   uuid,
    p_target_status text,
    p_remarks       text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_comp       public.complaints%ROWTYPE;
    v_prof       public.profiles%ROWTYPE;
    v_old_status text;
    v_now        timestamptz := now();
    v_event_type text;
    v_title      text;
    v_message    text;
BEGIN
    SELECT * INTO v_comp
    FROM public.complaints
    WHERE id = p_complaint_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'not_found', 'reason', 'Complaint not found');
    END IF;

    IF v_comp.assigned_provider_id IS DISTINCT FROM p_provider_id THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Only the assigned service provider can update this complaint');
    END IF;

    SELECT * INTO v_prof
    FROM public.profiles
    WHERE id = p_provider_id AND role = 'service_provider' AND is_active = true;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('outcome', 'forbidden', 'reason', 'Active service provider account required');
    END IF;

    v_old_status := v_comp.status;

    IF p_target_status = 'in_progress' THEN
        IF v_comp.status <> 'accepted' THEN
            RETURN jsonb_build_object('outcome', 'conflict', 'reason', 'Invalid status transition from current complaint state');
        END IF;

        UPDATE public.complaints
        SET status = 'in_progress',
            started_at = v_now,
            updated_at = v_now
        WHERE id = p_complaint_id
        RETURNING * INTO v_comp;

        v_event_type := 'complaint_in_progress';
        v_title := 'Work Started';
        v_message := format('%s started work on %s.', v_prof.full_name, v_comp.complaint_code);

    ELSIF p_target_status = 'completed' THEN
        IF v_comp.status <> 'in_progress' THEN
            RETURN jsonb_build_object('outcome', 'conflict', 'reason', 'Invalid status transition from current complaint state');
        END IF;

        UPDATE public.complaints
        SET status = 'completed',
            completed_at = v_now,
            completion_notes = NULLIF(btrim(COALESCE(p_remarks, '')), ''),
            updated_at = v_now
        WHERE id = p_complaint_id
        RETURNING * INTO v_comp;

        v_event_type := 'complaint_completed';
        v_title := 'Complaint Completed';
        v_message := format('%s marked %s as completed.', v_prof.full_name, v_comp.complaint_code);

    ELSE
        RETURN jsonb_build_object('outcome', 'conflict', 'reason', 'Unsupported target status');
    END IF;

    INSERT INTO public.status_history (
        complaint_id,
        old_status,
        new_status,
        actor_id,
        actor_role,
        remarks,
        created_at
    )
    VALUES (
        p_complaint_id,
        v_old_status,
        p_target_status,
        p_provider_id,
        'service_provider',
        NULLIF(btrim(COALESCE(p_remarks, '')), ''),
        v_now
    );

    INSERT INTO public.notifications (
        recipient_id,
        apartment_id,
        complaint_id,
        event_type,
        title,
        message,
        created_at
    )
    VALUES (
        v_comp.resident_id,
        v_comp.apartment_id,
        p_complaint_id,
        v_event_type,
        v_title,
        v_message,
        v_now
    );

    RETURN jsonb_build_object('outcome', 'ok', 'complaint', to_jsonb(v_comp));
END;
$$;

REVOKE ALL ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.accept_complaint(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_complaint(uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.transition_complaint_status(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_complaint_status(uuid, uuid, text, text) TO service_role;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Helpers & Policies
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_apartment_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT p.apartment_id
    FROM public.profiles p
    LEFT JOIN public.apartments a ON a.id = p.apartment_id
    WHERE p.id = auth.uid()
      AND p.is_active = true
      AND (p.apartment_id IS NULL OR a.is_active = true);
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_provider_eligible_for_category(p_category_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.service_providers sp
        JOIN public.provider_categories pc ON pc.provider_id = sp.user_id
        WHERE sp.user_id = auth.uid()
          AND sp.approval_status = 'approved'
          AND pc.category_id = p_category_id
    );
$$;

REVOKE ALL ON FUNCTION public.current_user_apartment_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_apartment_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_provider_eligible_for_category(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_provider_eligible_for_category(uuid) TO authenticated, service_role;

ALTER TABLE public.apartments          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apartment_managers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_me_too    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preventive_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_feedback  ENABLE ROW LEVEL SECURITY;

-- Public / authenticated read policies (Realtime + scoped reads; mutations go via FastAPI service_role)
DROP POLICY IF EXISTS apartments_read_active ON public.apartments;
CREATE POLICY apartments_read_active ON public.apartments
    FOR SELECT TO anon, authenticated
    USING (is_active = true OR public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS categories_read_active ON public.categories;
CREATE POLICY categories_read_active ON public.categories
    FOR SELECT TO anon, authenticated
    USING (is_active = true OR public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS profiles_read_self_or_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_read_self_or_manager ON public.profiles;
CREATE POLICY profiles_read_self_or_manager ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.current_user_role() = 'super_admin'
        OR (public.current_user_role() = 'apartment_manager' AND apartment_id = public.current_user_apartment_id())
    );

DROP POLICY IF EXISTS apartment_managers_read_self_or_super ON public.apartment_managers;
CREATE POLICY apartment_managers_read_self_or_super ON public.apartment_managers
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR public.current_user_role() = 'super_admin'
    );

DROP POLICY IF EXISTS notifications_read_own ON public.notifications;
CREATE POLICY notifications_read_own ON public.notifications
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS announcements_read_same_apt ON public.announcements;
CREATE POLICY announcements_read_same_apt ON public.announcements
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR apartment_id = public.current_user_apartment_id()
    );

DROP POLICY IF EXISTS complaints_read_authorized ON public.complaints;
CREATE POLICY complaints_read_authorized ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR (
            apartment_id = public.current_user_apartment_id()
            AND (
                public.current_user_role() = 'apartment_manager'
                OR (public.current_user_role() = 'resident' AND resident_id = auth.uid())
                OR (
                    public.current_user_role() = 'service_provider'
                    AND (
                        assigned_provider_id = auth.uid()
                        OR (status = 'pending' AND public.is_provider_eligible_for_category(category_id))
                    )
                )
            )
        )
    );

DROP POLICY IF EXISTS feedback_read_authorized ON public.complaint_feedback;
CREATE POLICY feedback_read_authorized ON public.complaint_feedback
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR (
            apartment_id = public.current_user_apartment_id()
            AND (
                public.current_user_role() = 'apartment_manager'
                OR resident_id = auth.uid()
                OR provider_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS audit_logs_read_authorized ON public.audit_logs;
CREATE POLICY audit_logs_read_authorized ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR (public.current_user_role() = 'apartment_manager' AND apartment_id = public.current_user_apartment_id())
    );

-- ----------------------------------------------------------------------------
-- 8. Realtime Publication (for useAdminRealtime & useRealtimeSync hooks)
-- ----------------------------------------------------------------------------
ALTER TABLE public.complaints    REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.announcements REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'complaints'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'announcements'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements;
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 9. Private Storage Bucket for Complaint Photos
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'complaint-attachments',
    'complaint-attachments',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. Seed Data (Categories + Starter Apartment, Blocks & Units)
-- ----------------------------------------------------------------------------
INSERT INTO public.categories (slug, name, description, icon_name, is_active, sort_order)
VALUES
    ('plumbing',            'Plumbing',            'Leaks, drainage, valves & water supply',             'Droplets',    true, 10),
    ('electrical',          'Electrical',          'Switchgear, corridor lights & power faults',         'Zap',         true, 20),
    ('carpentry',           'Carpentry',           'Doors, hinges, locks & fixtures',                    'Hammer',      true, 30),
    ('housekeeping',        'Housekeeping',        'Common area sanitation & deep cleaning',             'Sparkles',    true, 40),
    ('elevator-lift',       'Elevator & Lift',     'Lift sensors, doors & safety checks',                'ArrowUpDown', true, 50),
    ('security-intercom',   'Security & Intercom', 'Gate access, CCTV & intercom units',                 'ShieldCheck', true, 60),
    ('hvac-cooling',        'HVAC & Cooling',      'Ventilation, ducts & exhaust units',                 'Wind',        true, 70),
    ('general-maintenance', 'General Maintenance', 'Painting & miscellaneous facility repairs',          'Wrench',      true, 80),
    ('laundry',             'Laundry',             'Wash, ironing, dry cleaning & utility pickup',       'Shirt',       true, 90),
    ('civil-services',      'Civil Services',      'Masonry, tiling, waterproofing & plastering',        'HardHat',     true, 100)
ON CONFLICT (slug) DO UPDATE
SET name        = EXCLUDED.name,
    description = EXCLUDED.description,
    icon_name   = EXCLUDED.icon_name,
    is_active   = EXCLUDED.is_active,
    sort_order  = EXCLUDED.sort_order;

INSERT INTO public.apartments (id, name, code, address, city, is_active)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'Skyline Residency',
    'SKY-01',
    '12 Civic Avenue',
    'Bengaluru',
    true
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.blocks (id, apartment_id, name)
VALUES
    ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', 'Block A'),
    ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Block B')
ON CONFLICT (apartment_id, name) DO NOTHING;

INSERT INTO public.units (apartment_id, block_id, unit_number, floor)
VALUES
    ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-101', '1st Floor'),
    ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'A-102', '1st Floor'),
    ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-201', '2nd Floor'),
    ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222202', 'B-202', '2nd Floor')
ON CONFLICT (block_id, unit_number) DO NOTHING;
```

---

### Part 2: Create Super Admin & First Apartment Manager Accounts

1. Go to **Supabase Dashboard → Authentication → Users → Add user → Create new user** (enable **Auto Confirm User**) for:
   - Super Admin: `superadmin123@gmail.com` / `Superadmin123@`
   - First Apartment Manager: `navaneeth3239@gmail.com` / `Navee3239@`
2. Run [SUPABASE_SUPERADMIN_AND_MANAGER_SEED.sql](file:///d:/Web%20desisning/Final%20yer%20project/SUPABASE_SUPERADMIN_AND_MANAGER_SEED.sql) in the **SQL Editor**.


---

### Part 3: Safe Update Script for an Existing Database (No Data Loss)

If your Supabase database already exists (including if `profiles.role` previously used the `app_role` enum), run [SUPABASE_MIGRATION_MULTI_APARTMENT.sql](file:///d:/Web%20desisning/Final%20yer%20project/SUPABASE_MIGRATION_MULTI_APARTMENT.sql) in **Supabase Dashboard → SQL Editor → New query** (it converts `role` / `actor_role` to `text` safely, migrates `'admin'` → `'apartment_manager'`, adds `'super_admin'`, creates all missing tables/columns, and updates RLS policies in a single run), and then run [SUPABASE_SUPERADMIN_AND_MANAGER_SEED.sql](file:///d:/Web%20desisning/Final%20yer%20project/SUPABASE_SUPERADMIN_AND_MANAGER_SEED.sql).
