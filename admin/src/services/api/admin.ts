const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1';

export interface ReviewItem { id: number; requestId?: number; text: string; suggestedCategory: string; confidence: number; status: string }
<<<<<<< HEAD
=======
export interface UnmatchedRequest { id: number; requestId: number; text: string; reason: string; createdAt: string }
export interface ServiceCategory { id: string; name: string }
<<<<<<< HEAD
>>>>>>> origin/develop
=======
export interface AdminUser { user_id: number; full_name: string; email: string; role: string }
export interface LoginResponse { access_token: string; token_type: string; user: AdminUser }
export interface PendingProvider { providerId: number; name: string; email: string; businessName?: string; createdAt?: string }

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const token = localStorage.getItem('wedalink_admin_token');
  const response = await fetch(`${API_URL}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined)
    const detail = typeof body === 'object' && body !== null && 'detail' in body ? body.detail : undefined
    throw new ApiError(response.status, typeof detail === 'string' ? detail : 'Admin request failed')
  }
  return response.json();
};

export const adminApi = {
  login: (email: string, password: string) => request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
  currentUser: () => request<AdminUser>('/auth/me'),
  saveToken: (token: string) => localStorage.setItem('wedalink_admin_token', token),
  clearToken: () => localStorage.removeItem('wedalink_admin_token'),
  pendingProviders: () => request<PendingProvider[]>('/admin/providers/pending'),
  decideProvider: (id: number, decision: 'approve' | 'reject') =>
    request(`/admin/providers/${id}/${decision}`, { method: 'POST' }),
  queue: () => request<ReviewItem[]>('/admin/ai/review-queue'),
<<<<<<< HEAD
  stats: () => request<{ pendingReviews: number; approvedReviews: number; rejectedReviews: number; pendingCategoryProposals: number }>('/admin/ai/stats'),
=======
  unmatched: () => request<UnmatchedRequest[]>('/admin/ai/unmatched-requests'),
  categories: () => request<ServiceCategory[]>('/requests/categories'),
  reviewUnmatched: (id: number, decision: 'assign' | 'close', categoryId?: number) =>
    request(`/admin/ai/unmatched-requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, ...(categoryId === undefined ? {} : { categoryId }) }),
    }),
  stats: () => request<{ pendingReviews: number; approvedReviews: number; rejectedReviews: number; pendingCategoryProposals: number; pendingUnmatchedRequests: number }>('/admin/ai/stats'),
>>>>>>> origin/develop
  decide: (id: number, decision: 'approve' | 'reject', category?: string) => request(`/admin/ai/review-queue/${id}/${decision}`, { method: 'POST', body: JSON.stringify({ category }) }),
};
