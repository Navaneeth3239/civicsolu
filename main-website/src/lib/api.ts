import type {
  AdminDashboardMetrics,
  AnnouncementItem,
  ApiErrorEnvelope,
  BlockItem,
  CategorySummary,
  ComplaintDetail,
  ComplaintStatus,
  ComplaintSummary,
  MaintenanceRunResult,
  MeResponse,
  NotificationItem,
  PaginatedResponse,
  PreventiveScheduleItem,
  ProviderAdminItem,
  ProviderApprovalStatus,
  ProviderPreviewResponse,
  RecurrenceFrequency,
  ResidentAdminItem,
  ResidentPreviewResponse,
  UnitAdminItem,
  VerificationStatus,
} from '@shared/types/api';
import { supabase } from './supabase';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getAccessToken(): Promise<string> {
  if (!supabase) {
    throw new ApiClientError(500, 'config_missing', 'Supabase client is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new ApiClientError(401, 'unauthorized', 'Session expired. Please sign in again.');
  }
  return token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let errCode = `http_${res.status}`;
    let errMsg = res.statusText || 'Request failed';
    try {
      const parsed = (await res.json()) as ApiErrorEnvelope;
      if (parsed?.error) {
        errCode = parsed.error.code;
        errMsg = parsed.error.message;
      }
    } catch {
      // ignore
    }
    throw new ApiClientError(res.status, errCode, errMsg);
  }
  return (await res.json()) as T;
}

export const adminApi = {
  getMe: () => request<MeResponse>('/me'),
  getDashboard: () => request<AdminDashboardMetrics>('/admin/dashboard'),

  getComplaints: (params?: {
    status?: ComplaintStatus;
    category_id?: string;
    search?: string;
    page?: number;
    page_size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category_id) qs.set('category_id', params.category_id);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.page_size) qs.set('page_size', String(params.page_size));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<PaginatedResponse<ComplaintSummary>>(`/admin/complaints${suffix}`);
  },

  getComplaintDetail: (id: string) => request<ComplaintDetail>(`/complaints/${id}`),

  downloadMonthlyComplaintsExcel: async (month: string): Promise<void> => {
    const token = await getAccessToken();
    const res = await fetch(
      `${API_BASE}/admin/complaints/export?month=${encodeURIComponent(month)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!res.ok) {
      let msg = res.statusText || 'Export failed';
      try {
        const parsed = (await res.json()) as ApiErrorEnvelope;
        if (parsed?.error?.message) msg = parsed.error.message;
      } catch {
        // ignore
      }
      throw new ApiClientError(res.status, `http_${res.status}`, msg);
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || `CivicSolu_Complaints_${month}.xlsx`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  getResidents: (page = 1) =>
    request<PaginatedResponse<ResidentAdminItem>>(`/admin/residents?page=${page}`),
  createResident: (payload: {
    full_name: string;
    email: string;
    phone: string;
    unit_id: string;
    password: string;
    verification_status?: VerificationStatus;
  }) =>
    request<ResidentAdminItem>('/admin/residents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyResident: (userId: string, verificationStatus: VerificationStatus) =>
    request<ResidentAdminItem>(`/admin/residents/${userId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verification_status: verificationStatus }),
    }),
  getResidentPreview: (userId: string) =>
    request<ResidentPreviewResponse>(`/admin/residents/${userId}/preview`),

  getProviders: (page = 1) =>
    request<PaginatedResponse<ProviderAdminItem>>(`/admin/providers?page=${page}`),
  getProviderPreview: (userId: string) =>
    request<ProviderPreviewResponse>(`/admin/providers/${userId}/preview`),
  updateProviderApproval: (
    userId: string,
    approvalStatus: ProviderApprovalStatus,
    categoryIds?: string[],
  ) =>
    request<ProviderAdminItem>(`/admin/providers/${userId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({
        approval_status: approvalStatus,
        category_ids: categoryIds ?? null,
      }),
    }),

  getBlocks: () => request<BlockItem[]>('/admin/blocks'),
  createBlock: (name: string) =>
    request<BlockItem>('/admin/blocks', { method: 'POST', body: JSON.stringify({ name }) }),

  getUnits: () => request<UnitAdminItem[]>('/admin/units'),
  createUnit: (payload: { block_id: string; unit_number: string; floor: string }) =>
    request<UnitAdminItem>('/admin/units', { method: 'POST', body: JSON.stringify(payload) }),

  getCategories: () => request<CategorySummary[]>('/admin/categories'),
  createCategory: (payload: {
    slug: string;
    name: string;
    description: string;
    icon_name: string;
  }) => request<CategorySummary>('/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: string, payload: { is_active?: boolean; name?: string }) =>
    request<CategorySummary>(`/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAnnouncements: () => request<PaginatedResponse<AnnouncementItem>>('/announcements'),
  createAnnouncement: (payload: { title: string; content: string; is_pinned: boolean }) =>
    request<AnnouncementItem>('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNotifications: () => request<PaginatedResponse<NotificationItem>>('/notifications'),
  markNotificationRead: (id: string) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),

  getMaintenanceSchedules: () =>
    request<PreventiveScheduleItem[]>('/admin/maintenance/schedules'),
  createMaintenanceSchedule: (payload: {
    category_id: string;
    title: string;
    description: string;
    location_label: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    frequency: RecurrenceFrequency;
    interval_days: number;
    next_run_at: string;
    is_active?: boolean;
  }) =>
    request<PreventiveScheduleItem>('/admin/maintenance/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMaintenanceSchedule: (
    scheduleId: string,
    payload: { is_active?: boolean; next_run_at?: string },
  ) =>
    request<PreventiveScheduleItem>(`/admin/maintenance/schedules/${scheduleId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMaintenanceSchedule: async (scheduleId: string): Promise<void> => {
    const token = await getAccessToken();
    const res = await fetch(`${API_BASE}/admin/maintenance/schedules/${scheduleId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new ApiClientError(res.status, `http_${res.status}`, 'Unable to delete schedule.');
    }
  },
  runDueMaintenance: () =>
    request<MaintenanceRunResult>('/admin/maintenance/run-due', { method: 'POST' }),
};
