export type AppRole = 'resident' | 'service_provider' | 'apartment_manager' | 'super_admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type ProviderApprovalStatus = 'pending' | 'approved' | 'suspended';
export type ManagerApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ComplaintStatus = 'pending' | 'accepted' | 'in_progress' | 'completed';
export type AttachmentType = 'issue_photo' | 'completion_photo';
export type RecurrenceFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface ApartmentSummary {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  is_active?: boolean;
}

export interface UnitSummary {
  id: string;
  block_id: string;
  block_name: string;
  unit_number: string;
  floor: string;
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon_name: string;
  is_active: boolean;
  sort_order: number;
}

export interface MeResponse {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: AppRole;
  is_active: boolean;
  apartment: ApartmentSummary | null;
  unit?: UnitSummary | null;
  verification_status?: VerificationStatus | null;
  approval_status?: ProviderApprovalStatus | null;
  manager_approval_status?: ManagerApprovalStatus | null;
  is_available?: boolean | null;
  eligible_categories: CategorySummary[];
  average_rating?: number | null;
  rating_count?: number;
}

export interface ProviderPublicSummary {
  id: string;
  full_name: string;
  phone?: string | null;
}

export interface ResidentBrief {
  id: string;
  full_name: string;
  unit_number?: string | null;
  block_name?: string | null;
}

export interface StatusHistoryItem {
  id: string;
  old_status: ComplaintStatus | null;
  new_status: ComplaintStatus;
  actor_id: string;
  actor_name: string;
  actor_role: AppRole;
  remarks?: string | null;
  created_at: string;
}

export interface AttachmentItem {
  id: string;
  complaint_id: string;
  uploaded_by: string;
  attachment_type: AttachmentType;
  mime_type: string;
  byte_size: number;
  signed_url?: string | null;
  created_at: string;
}

export interface ComplaintSummary {
  id: string;
  complaint_code: string;
  apartment_id: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  title: string;
  description: string;
  location_label: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assigned_provider_id?: string | null;
  assigned_provider_name?: string | null;
  resident_name?: string | null;
  unit_number?: string | null;
  me_too_count?: number;
  has_me_too?: boolean;
  resident_confirmed_at?: string | null;
  reopen_count?: number;
  last_reopened_at?: string | null;
  escalated_at?: string | null;
  is_preventive?: boolean;
  schedule_id?: string | null;
  is_own_complaint?: boolean | null;
  created_at: string;
  accepted_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  updated_at: string;
}

export interface ComplaintFeedbackItem {
  id: string;
  complaint_id: string;
  resident_id: string;
  resident_name: string;
  provider_id: string;
  provider_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface ComplaintDetail extends ComplaintSummary {
  completion_notes?: string | null;
  assigned_provider?: ProviderPublicSummary | null;
  resident?: ResidentBrief | null;
  history: StatusHistoryItem[];
  attachments: AttachmentItem[];
  feedback?: ComplaintFeedbackItem | null;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  complaint_id?: string | null;
  event_type: string;
  title: string;
  message: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface AnnouncementItem {
  id: string;
  apartment_id: string;
  author_id: string;
  author_name: string;
  title: string;
  content: string;
  is_pinned: boolean;
  published_at: string;
  expires_at?: string | null;
}

export interface AdminDashboardMetrics {
  total_complaints: number;
  pending_count: number;
  accepted_count: number;
  in_progress_count: number;
  completed_count: number;
  escalated_count?: number;
  avg_resolution_hours?: number | null;
  verified_residents_count: number;
  approved_providers_count: number;
  pending_approvals_count: number;
  by_status: Array<{ status: ComplaintStatus; count: number }>;
  by_category: Array<{ category_id: string; category_name: string; count: number }>;
}

export interface ResidentAdminItem {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  unit_id: string;
  unit_number: string;
  block_name: string;
  verification_status: VerificationStatus;
  is_active: boolean;
  created_at: string;
}

export interface ProviderAdminItem {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  approval_status: ProviderApprovalStatus;
  is_available: boolean;
  is_active: boolean;
  categories: Array<{ id: string; name: string }>;
  average_rating?: number | null;
  rating_count?: number;
  created_at: string;
}

export interface BlockItem {
  id: string;
  apartment_id: string;
  name: string;
}

export interface UnitAdminItem {
  id: string;
  apartment_id: string;
  block_id: string;
  block_name: string;
  unit_number: string;
  floor: string;
}

export interface ProviderSignupPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  apartment_id: string;
  category_ids: string[];
}

export interface ProviderSignupResponse {
  user_id: string;
  email: string;
  full_name: string;
  approval_status: ProviderApprovalStatus;
  message: string;
}

export interface MeTooResponse {
  complaint_id: string;
  me_too_count: number;
  has_me_too: boolean;
}

export interface ActivityTimelineEntry {
  id: string;
  complaint_id: string;
  complaint_code: string;
  complaint_title: string;
  old_status?: ComplaintStatus | null;
  new_status: ComplaintStatus;
  actor_id: string;
  actor_name: string;
  actor_role: AppRole;
  remarks?: string | null;
  created_at: string;
}

export interface ResidentActivityStats {
  total_submitted: number;
  pending_count: number;
  active_count: number;
  completed_count: number;
  confirmed_count: number;
  reopened_count: number;
  me_too_count: number;
  feedback_count: number;
}

export interface ResidentPreviewResponse {
  resident: ResidentAdminItem;
  stats: ResidentActivityStats;
  complaints_submitted: ComplaintSummary[];
  me_too_complaints: ComplaintSummary[];
  feedback_given: ComplaintFeedbackItem[];
  recent_activity: ActivityTimelineEntry[];
}

export interface ProviderActivityStats {
  total_assigned: number;
  active_count: number;
  completed_count: number;
  confirmed_count: number;
  reopened_count: number;
  avg_resolution_hours?: number | null;
  average_rating?: number | null;
  rating_count: number;
}

export interface ProviderPreviewResponse {
  provider: ProviderAdminItem;
  stats: ProviderActivityStats;
  assigned_jobs: ComplaintSummary[];
  feedback_received: ComplaintFeedbackItem[];
  recent_activity: ActivityTimelineEntry[];
}

export interface PreventiveScheduleItem {
  id: string;
  apartment_id: string;
  category_id: string;
  category_name: string;
  title: string;
  description: string;
  location_label: string;
  priority: ComplaintPriority;
  frequency: RecurrenceFrequency;
  interval_days: number;
  next_run_at: string;
  last_run_at?: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
}

export interface MaintenanceRunResult {
  created_complaints: number;
  schedules_advanced: number;
  escalated_complaints: number;
}

export interface PushTokenItem {
  id: string;
  user_id: string;
  platform: string;
  device_label: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}


export interface ManagerSignupRequest {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  apartment_name: string;
  apartment_code: string;
  address: string;
  city: string;
}

export interface ManagerSignupResponse {
  user_id: string;
  email: string;
  full_name: string;
  apartment_id: string;
  apartment_code: string;
  approval_status: ManagerApprovalStatus;
  message: string;
}

export interface ApartmentMetricsRow {
  apartment_id: string;
  apartment_name: string;
  apartment_code: string;
  city: string;
  is_active: boolean;
  manager_user_id?: string | null;
  manager_name?: string | null;
  manager_email?: string | null;
  manager_approval_status?: ManagerApprovalStatus | null;
  total_complaints: number;
  pending_count: number;
  accepted_count: number;
  in_progress_count: number;
  completed_count: number;
  overdue_count: number;
  avg_resolution_hours?: number | null;
  average_rating?: number | null;
  residents_count: number;
  providers_count: number;
}

export interface SuperAdminDashboardMetrics {
  total_apartments: number;
  active_apartments: number;
  total_managers: number;
  pending_managers_count: number;
  total_residents: number;
  total_providers: number;
  total_complaints: number;
  pending_complaints: number;
  accepted_complaints: number;
  in_progress_complaints: number;
  completed_complaints: number;
  overdue_complaints: number;
  avg_resolution_hours?: number | null;
  average_rating?: number | null;
  apartments: ApartmentMetricsRow[];
}

export interface ManagerAdminItem {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  apartment_id: string;
  apartment_name: string;
  apartment_code: string;
  apartment_city: string;
  apartment_is_active: boolean;
  approval_status: ManagerApprovalStatus;
  is_active: boolean;
  approved_at?: string | null;
  created_at: string;
}

export interface ManagerPreviewResponse {
  manager: ManagerAdminItem;
  total_complaints: number;
  residents_count: number;
  providers_count: number;
  timeline: ActivityTimelineEntry[];
}

export interface SuperAdminApartmentItem {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  is_active: boolean;
  manager_user_id?: string | null;
  manager_name?: string | null;
  manager_email?: string | null;
  manager_approval_status?: ManagerApprovalStatus | null;
  residents_count: number;
  providers_count: number;
  complaints_count: number;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_id?: string | null;
  actor_email: string;
  actor_role: string;
  apartment_id?: string | null;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}
