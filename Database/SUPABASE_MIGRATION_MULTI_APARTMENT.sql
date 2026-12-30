-- ============================================================================
-- CivicSolu — Safe Multi-Apartment & 4-Role Migration Script (No Data Loss)
-- Works whether `role` is currently `text` OR `public.app_role` ENUM.
-- Run in Supabase Dashboard -> SQL Editor -> New query (single run)
-- ============================================================================

BEGIN;

-- 1. Drop existing RLS policies & helper function that may depend on `app_role`
DO $$
DECLARE
    pol record;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN (
              'apartments', 'blocks', 'units', 'profiles', 'apartment_managers',
              'residents', 'service_providers', 'categories', 'provider_categories',
              'complaints', 'complaint_me_too', 'preventive_schedules',
              'device_push_tokens', 'audit_logs', 'status_history', 'attachments',
              'notifications', 'announcements', 'complaint_feedback'
          )
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

DROP FUNCTION IF EXISTS public.current_user_role() CASCADE;

-- 2. Convert `profiles.role` and `status_history.actor_role` to `text` (safe if already text)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_apartment_for_role;
ALTER TABLE public.status_history DROP CONSTRAINT IF EXISTS status_history_actor_role_check;

ALTER TABLE public.profiles
    ALTER COLUMN role TYPE text USING role::text,
    ALTER COLUMN apartment_id DROP NOT NULL;

ALTER TABLE public.status_history
    ALTER COLUMN actor_role TYPE text USING actor_role::text;

-- 3. Migrate role 'admin' -> 'apartment_manager' & enforce 4-role constraints
UPDATE public.profiles
SET role = 'apartment_manager'
WHERE role = 'admin';

UPDATE public.status_history
SET actor_role = 'apartment_manager'
WHERE actor_role = 'admin';

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('resident', 'service_provider', 'apartment_manager', 'super_admin'));

ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_apartment_for_role
    CHECK (
        (role = 'super_admin' AND apartment_id IS NULL)
        OR (role <> 'super_admin' AND apartment_id IS NOT NULL)
    );

ALTER TABLE public.status_history
    ADD CONSTRAINT status_history_actor_role_check
    CHECK (actor_role IN ('resident', 'service_provider', 'apartment_manager', 'super_admin'));

-- 4. Apartment Managers Table (1 Approved Manager per Apartment)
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

CREATE INDEX IF NOT EXISTS idx_managers_apt_status
    ON public.apartment_managers (apartment_id, approval_status);

INSERT INTO public.apartment_managers (user_id, apartment_id, approval_status, approved_at)
SELECT p.id, p.apartment_id, 'approved', now()
FROM public.profiles p
WHERE p.role = 'apartment_manager'
  AND p.apartment_id IS NOT NULL
ON CONFLICT (user_id) DO UPDATE
SET apartment_id    = EXCLUDED.apartment_id,
    approval_status = 'approved',
    updated_at      = now();

-- 5. Missing Columns & Tables Expected by FastAPI Backend
ALTER TABLE public.complaints
    ADD COLUMN IF NOT EXISTS me_too_count          integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS resident_confirmed_at timestamptz,
    ADD COLUMN IF NOT EXISTS reopen_count          integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_reopened_at      timestamptz,
    ADD COLUMN IF NOT EXISTS escalated_at          timestamptz,
    ADD COLUMN IF NOT EXISTS is_preventive         boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS schedule_id           uuid;

CREATE TABLE IF NOT EXISTS public.complaint_me_too (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
    apartment_id uuid NOT NULL REFERENCES public.apartments(id) ON DELETE CASCADE,
    user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (complaint_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_me_too_complaint ON public.complaint_me_too(complaint_id);
CREATE INDEX IF NOT EXISTS idx_me_too_user ON public.complaint_me_too(user_id);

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

CREATE INDEX IF NOT EXISTS idx_schedules_apt_active
    ON public.preventive_schedules(apartment_id, is_active, next_run_at);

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

CREATE INDEX IF NOT EXISTS idx_push_tokens_user
    ON public.device_push_tokens(user_id, is_active);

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

CREATE INDEX IF NOT EXISTS idx_audit_logs_apt ON public.audit_logs(apartment_id, created_at DESC);

-- 6. Recreate RLS Helpers & Policies for 4 Roles + Active Apartment Isolation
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

REVOKE ALL ON FUNCTION public.current_user_apartment_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_apartment_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

ALTER TABLE public.apartments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apartment_managers   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_categories  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_me_too     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preventive_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.status_history       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_feedback   ENABLE ROW LEVEL SECURITY;

CREATE POLICY apartments_read_active ON public.apartments
    FOR SELECT TO anon, authenticated
    USING (is_active = true OR public.current_user_role() = 'super_admin');

CREATE POLICY categories_read_active ON public.categories
    FOR SELECT TO anon, authenticated
    USING (is_active = true OR public.current_user_role() = 'super_admin');

CREATE POLICY profiles_read_self_or_manager ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.current_user_role() = 'super_admin'
        OR (public.current_user_role() = 'apartment_manager' AND apartment_id = public.current_user_apartment_id())
    );

CREATE POLICY apartment_managers_read_self_or_super ON public.apartment_managers
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.current_user_role() = 'super_admin');

CREATE POLICY notifications_read_own ON public.notifications
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid());

CREATE POLICY announcements_read_same_apt ON public.announcements
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR apartment_id = public.current_user_apartment_id()
    );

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

CREATE POLICY audit_logs_read_authorized ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        public.current_user_role() = 'super_admin'
        OR (public.current_user_role() = 'apartment_manager' AND apartment_id = public.current_user_apartment_id())
    );

COMMIT;
