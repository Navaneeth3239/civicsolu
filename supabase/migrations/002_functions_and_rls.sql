-- CivicSolu 002_functions_and_rls.sql
-- Transactional RPC functions, Row Level Security policies, Storage bucket, and Realtime.

-- Helper functions for RLS (do not expose arbitrary lookups)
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

-- Transactional RPC: Resident submits a complaint + initial status history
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
        apartment_id,
        unit_id,
        resident_id,
        category_id,
        title,
        description,
        location_label,
        priority,
        status
    ) VALUES (
        v_resident.apartment_id,
        v_resident.unit_id,
        v_resident.user_id,
        p_category_id,
        btrim(p_title),
        btrim(p_description),
        btrim(p_location_label),
        p_priority,
        'pending'
    ) RETURNING * INTO v_complaint;

    INSERT INTO public.status_history (
        complaint_id, old_status, new_status, actor_id, actor_role, remarks
    ) VALUES (
        v_complaint.id, NULL, 'pending', p_resident_id, 'resident', 'Complaint submitted'
    );

    RETURN v_complaint;
END;
$$;

-- Transactional RPC: Atomic provider acceptance (prevents double-assignment race)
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

    -- Conditional atomic update: only succeeds if still pending & unassigned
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

-- Transactional RPC: Start Work (accepted -> in_progress) or Complete (in_progress -> completed)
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

-- Restrict privileged RPCs strictly to backend service_role
REVOKE ALL ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, complaint_priority) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_complaint(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_complaint_status(uuid, uuid, complaint_status, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_complaint_with_history(uuid, uuid, text, text, text, complaint_priority) TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_complaint(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.transition_complaint_status(uuid, uuid, complaint_status, text) TO service_role;

-- Enable Row Level Security on all tables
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

-- Apartments / Blocks / Units / Categories: scoped read
CREATE POLICY apartments_select_scoped ON public.apartments
    FOR SELECT TO authenticated
    USING (id = public.auth_apartment_id());

CREATE POLICY blocks_select_scoped ON public.blocks
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

CREATE POLICY units_select_scoped ON public.units
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

CREATE POLICY categories_select_active ON public.categories
    FOR SELECT TO authenticated
    USING (is_active = true OR public.auth_role() = 'admin');

-- Profiles: own row or same-apartment admin
CREATE POLICY profiles_select_own_or_admin ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

-- Residents: own row or same-apartment admin
CREATE POLICY residents_select_own_or_admin ON public.residents
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

-- Service providers: own row or same-apartment admin
CREATE POLICY providers_select_own_or_admin ON public.service_providers
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR (public.auth_role() = 'admin' AND apartment_id = public.auth_apartment_id())
    );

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

-- Complaints: strict isolation per role (NO direct client INSERT/UPDATE/DELETE)
CREATE POLICY complaints_select_resident ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.auth_role() = 'resident'
        AND apartment_id = public.auth_apartment_id()
        AND resident_id = auth.uid()
    );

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

CREATE POLICY complaints_select_admin ON public.complaints
    FOR SELECT TO authenticated
    USING (
        public.auth_role() = 'admin'
        AND apartment_id = public.auth_apartment_id()
    );

-- Status history: visible only to viewers authorized on the parent complaint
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

-- Attachments: visible only to viewers authorized on the parent complaint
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

-- Notifications: own read + mark read only
CREATE POLICY notifications_select_own ON public.notifications
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid());

CREATE POLICY notifications_update_own_read ON public.notifications
    FOR UPDATE TO authenticated
    USING (recipient_id = auth.uid())
    WITH CHECK (recipient_id = auth.uid());

-- Announcements: same apartment
CREATE POLICY announcements_select_scoped ON public.announcements
    FOR SELECT TO authenticated
    USING (apartment_id = public.auth_apartment_id());

-- Private Storage bucket for complaint photos (served via FastAPI signed URLs)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'complaint-attachments',
    'complaint-attachments',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Realtime publication (only authorized rows are sent due to RLS above)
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
