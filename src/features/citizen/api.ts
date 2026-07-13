import { apiClient } from '../../services/api/client';
import {
  normalizeApplication,
  normalizeApplicationList,
  normalizeChatResponse,
  normalizeDashboard,
  normalizeNotification,
  normalizeNotificationList,
  normalizePolicy,
  normalizePolicyList,
  normalizeSupportResult,
} from './normalize';
import type {
  ApplicationFilters,
  ApplicationTransitionPayload,
  CreateApplicationPayload,
  PolicyFilters,
  SupportRequestPayload,
} from './types';

function compactParams(values: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) => value !== '' && value !== undefined && value !== null,
    ),
  );
}

export const citizenApi = {
  async getDashboard() {
    const [dashboard, applications, notifications, policies] = await Promise.allSettled([
      apiClient.get('/dashboard/citizen'),
      apiClient.get('/applications', { params: { scope: 'SELF', page: 1, pageSize: 4 } }),
      apiClient.get('/notifications', { params: { page: 1, pageSize: 5 } }),
      apiClient.get('/policies', { params: { published: true, page: 1, pageSize: 3 } }),
    ]);
    if (dashboard.status === 'rejected') throw dashboard.reason;
    const result = normalizeDashboard(dashboard.value.data);
    if (applications.status === 'fulfilled') {
      result.recentApplications = normalizeApplicationList(applications.value.data).items;
      result.supplementApplications = result.recentApplications.filter((item) =>
        ['SUPPLEMENT_REQUIRED', 'WAITING_FOR_ADDITIONAL_DOCUMENTS'].includes(item.status),
      ).length;
    }
    if (notifications.status === 'fulfilled') {
      result.recentNotifications = normalizeNotificationList(notifications.value.data).items;
      result.unreadNotifications = result.recentNotifications.filter((item) => !item.read).length;
    }
    if (policies.status === 'fulfilled') {
      result.recommendedPolicies = normalizePolicyList(policies.value.data).items;
    }
    return result;
  },

  async getPolicies(filters: PolicyFilters = {}) {
    const response = await apiClient.get('/policies', {
      params: compactParams({
        q: filters.search,
        search: filters.search,
        category: filters.category,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 12,
        published: true,
        status: 'ACTIVE',
      }),
    });
    return normalizePolicyList(response.data);
  },

  async getPolicy(id: string) {
    try {
      const response = await apiClient.get(`/policies/${encodeURIComponent(id)}`);
      return normalizePolicy(response.data);
    } catch (error) {
      // Some replaceable APIs expose policies only as a collection. Keep the detail
      // screen compatible without letting presentation code know the transport shape.
      const response = await apiClient.get('/policies', {
        params: { id, published: true, page: 1, pageSize: 100 },
      });
      const policy = normalizePolicyList(response.data).items.find(
        (item) => item.id === id || item.code === id,
      );
      if (!policy) throw error;
      return policy;
    }
  },

  async getApplications(filters: ApplicationFilters = {}) {
    const response = await apiClient.get('/applications', {
      params: compactParams({
        scope: 'SELF',
        q: filters.search,
        search: filters.search,
        status: filters.status,
        page: filters.page ?? 1,
        pageSize: filters.pageSize ?? 10,
      }),
    });
    return normalizeApplicationList(response.data);
  },

  async getApplication(id: string) {
    const response = await apiClient.get(`/applications/${encodeURIComponent(id)}`);
    return normalizeApplication(response.data);
  },

  async createApplication(payload: CreateApplicationPayload) {
    const response = await apiClient.post('/applications', {
      ...payload,
      citizenName: payload.fullName ?? payload.applicantName,
      contactPhone: payload.phone,
      contactEmail: payload.email,
      details: payload.householdNote?.trim() || 'Hồ sơ đăng ký trực tuyến.',
      submit: payload.mode === 'SUBMIT',
      documents: payload.documents.map((document, index) => ({
        ...document,
        id: `upload-${Date.now()}-${index}`,
        applicationId: '',
        category: 'SUPPORTING',
        mimeType: document.type,
        storageUrl: `/mock-files/${encodeURIComponent(document.fileName)}`,
        uploadedAt: new Date().toISOString(),
        uploadedBy: 'current-citizen',
        required: false,
        ocrStatus: 'NOT_STARTED',
      })),
    });
    return normalizeApplication(response.data);
  },

  async transitionApplication(id: string, payload: ApplicationTransitionPayload) {
    try {
      const response = await apiClient.post(
        `/applications/${encodeURIComponent(id)}/transition`,
        payload,
      );
      return normalizeApplication(response.data);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status !== 404 && status !== 405) throw error;
      const response = await apiClient.post(
        `/applications/${encodeURIComponent(id)}/transitions`,
        payload,
      );
      return normalizeApplication(response.data);
    }
  },

  async getNotifications(params: { read?: boolean; page?: number; pageSize?: number } = {}) {
    const response = await apiClient.get('/notifications', {
      params: compactParams({
        read: params.read,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      }),
    });
    const result = normalizeNotificationList(response.data);
    if (params.read !== undefined) {
      result.items = result.items.filter((notification) => notification.read === params.read);
      result.total = result.items.length;
    }
    return result;
  },

  async markNotificationRead(id: string) {
    const response = await apiClient.patch(`/notifications/${encodeURIComponent(id)}`, {
      read: true,
      action: 'MARK_READ',
    });
    return normalizeNotification(response.data);
  },

  async markAllNotificationsRead() {
    await apiClient.patch('/notifications', { action: 'MARK_ALL_READ', read: true });
  },

  async sendChatMessage(question: string) {
    const response = await apiClient.post('/chat', { message: question, question });
    return normalizeChatResponse(response.data);
  },

  async submitSupportRequest(payload: SupportRequestPayload) {
    const response = await apiClient.post('/support', {
      ...payload,
      attachmentName: payload.attachment?.name ?? payload.attachmentName,
      contact: payload.contact || payload.contactEmail || payload.contactPhone,
    });
    return normalizeSupportResult(response.data);
  },
};
