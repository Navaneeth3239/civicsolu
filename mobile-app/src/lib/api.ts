import type {
  ApiErrorEnvelope,
  AnnouncementItem,
  AttachmentItem,
  AttachmentType,
  CategorySummary,
  ComplaintDetail,
  ComplaintFeedbackItem,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintSummary,
  MeResponse,
  MeTooResponse,
  NotificationItem,
  PaginatedResponse,
  PreventiveScheduleItem,
  ProviderSignupPayload,
  ProviderSignupResponse,
  PushTokenItem,
} from '@shared/types/api';
import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1';

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function getAccessToken(): Promise<string> {
  if (!supabase) {
    throw new ApiClientError(500, 'config_missing', 'Supabase client is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new ApiClientError(401, 'unauthorized', 'Your session has expired. Please sign in again.');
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
    let details: unknown;
    try {
      const parsed = (await res.json()) as ApiErrorEnvelope;
      if (parsed?.error) {
        errCode = parsed.error.code;
        errMsg = parsed.error.message;
        details = parsed.error.details;
      }
    } catch {
      // Ignore JSON parse errors on unexpected responses
    }
    throw new ApiClientError(res.status, errCode, errMsg, details);
  }
  return (await res.json()) as T;
}

async function publicRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let errCode = `http_${res.status}`;
    let errMsg = res.statusText || 'Request failed';
    let details: unknown;
    try {
      const parsed = (await res.json()) as ApiErrorEnvelope;
      if (parsed?.error) {
        errCode = parsed.error.code;
        errMsg = parsed.error.message;
        details = parsed.error.details;
      }
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiClientError(res.status, errCode, errMsg, details);
  }
  return (await res.json()) as T;
}

export const mobileApi = {
  getPublicApartments: () => publicRequest<import('@shared/types/api').ApartmentSummary[]>('/public/apartments'),
  getPublicCategories: () => publicRequest<CategorySummary[]>('/public/categories'),
  signupProvider: (payload: ProviderSignupPayload) =>
    publicRequest<ProviderSignupResponse>('/auth/provider-signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<MeResponse>('/me'),
  getCategories: () => request<CategorySummary[]>('/categories'),

  createComplaint: (payload: {
    category_id: string;
    title: string;
    description: string;
    location_label: string;
    priority: ComplaintPriority;
  }) =>
    request<ComplaintDetail>('/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyComplaints: (params?: { status?: ComplaintStatus; search?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<PaginatedResponse<ComplaintSummary>>(`/complaints/me${suffix}`);
  },

  getApartmentComplaints: (params?: {
    status?: ComplaintStatus;
    categoryId?: string;
    search?: string;
    page?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.categoryId) qs.set('category_id', params.categoryId);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<PaginatedResponse<ComplaintSummary>>(`/complaints/apartment${suffix}`);
  },

  toggleMeToo: (id: string) =>
    request<MeTooResponse>(`/complaints/${id}/me-too`, { method: 'POST' }),

  confirmComplaint: (id: string, remarks?: string) =>
    request<ComplaintDetail>(`/complaints/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ remarks: remarks || null }),
    }),

  reopenComplaint: (id: string, reason: string, reassign = false) =>
    request<ComplaintDetail>(`/complaints/${id}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason, reassign }),
    }),

  getComplaintDetail: (id: string) => request<ComplaintDetail>(`/complaints/${id}`),

  uploadAttachment: (complaintId: string, file: File, attachmentType: AttachmentType) => {
    const form = new FormData();
    form.append('file', file);
    form.append('attachment_type', attachmentType);
    return request<AttachmentItem>(`/complaints/${complaintId}/attachments`, {
      method: 'POST',
      body: form,
    });
  },

  getProviderAvailable: (categoryId?: string) => {
    const qs = categoryId ? `?category_id=${encodeURIComponent(categoryId)}` : '';
    return request<PaginatedResponse<ComplaintSummary>>(`/provider/available${qs}`);
  },

  getProviderTasks: (status?: ComplaintStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<PaginatedResponse<ComplaintSummary>>(`/provider/tasks${qs}`);
  },

  acceptComplaint: (id: string) =>
    request<ComplaintDetail>(`/complaints/${id}/accept`, { method: 'POST' }),

  startComplaint: (id: string, remarks?: string) =>
    request<ComplaintDetail>(`/complaints/${id}/start`, {
      method: 'POST',
      body: JSON.stringify({ remarks: remarks || null }),
    }),

  completeComplaint: (id: string, completionNotes: string) =>
    request<ComplaintDetail>(`/complaints/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completion_notes: completionNotes }),
    }),

  submitComplaintFeedback: (id: string, rating: number, comment: string) =>
    request<ComplaintFeedbackItem>(`/complaints/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    }),

  getProviderFeedback: () => request<PaginatedResponse<ComplaintFeedbackItem>>('/provider/feedback'),

  getNotifications: () => request<PaginatedResponse<NotificationItem>>('/notifications'),
  markNotificationRead: (id: string) =>
    request<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),
  getAnnouncements: () => request<PaginatedResponse<AnnouncementItem>>('/announcements'),
  getMaintenanceSchedules: () => request<PreventiveScheduleItem[]>('/maintenance/schedules'),
  registerPushToken: (payload: { token: string; platform: string; device_label: string }) =>
    request<PushTokenItem>('/me/push-tokens', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
