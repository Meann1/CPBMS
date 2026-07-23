import { apiClient, workflowApiClient } from '../../services/api/client';
import {
  mapSpringPage,
  normalizeBackendError,
  unwrapApiResponse,
  type ApiResponse,
  type BackendPageResult,
  type SpringPage,
} from '../../services/api/backendContracts';
import { backendClient } from '../../services/api/backendClient';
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
  ApplicationFormPayload,
  ApplicationTransitionPayload,
  CitizenSupportRequest,
  CreateBackendSupportRequestPayload,
  CreateApplicationPayload,
  PolicyFilters,
  SupportRequestPayload,
  SupportRequestResult,
} from './types';

function applicationDocuments(payload: ApplicationFormPayload, applicationId = '') {
  const now = new Date().toISOString();
  return payload.documents.map((document, index) => ({
    ...document,
    id: document.id ?? `upload-${Date.now()}-${index}`,
    applicationId,
    category: 'SUPPORTING',
    mimeType: document.type,
    storageUrl: document.url ?? `/mock-files/${encodeURIComponent(document.fileName)}`,
    uploadedAt: document.uploadedAt ?? now,
    uploadedBy: 'current-citizen',
    required: document.required ?? false,
    ocrStatus: document.ocrStatus ?? 'NOT_STARTED',
  }));
}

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
      workflowApiClient.get('/dashboard/citizen'),
      workflowApiClient.get('/applications', { params: { scope: 'SELF', page: 1, pageSize: 4 } }),
      workflowApiClient.get('/notifications', { params: { page: 1, pageSize: 5 } }),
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
    const response = await workflowApiClient.get('/applications', {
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
    const response = await workflowApiClient.get(`/applications/${encodeURIComponent(id)}`);
    return normalizeApplication(response.data);
  },

  async createApplication(payload: CreateApplicationPayload) {
    const response = await workflowApiClient.post('/applications', {
      ...payload,
      citizenName: payload.fullName ?? payload.applicantName,
      contactPhone: payload.phone,
      contactEmail: payload.email,
      details: payload.householdNote?.trim() || 'Hồ sơ đăng ký trực tuyến.',
      submit: payload.mode === 'SUBMIT',
      documents: applicationDocuments(payload),
    });
    return normalizeApplication(response.data);
  },

  async updateApplication(id: string, payload: ApplicationFormPayload) {
    const response = await workflowApiClient.patch(`/applications/${encodeURIComponent(id)}`, {
      policyId: payload.policyId,
      citizenName: payload.fullName ?? payload.applicantName,
      citizenId: payload.citizenId,
      dateOfBirth: payload.dateOfBirth,
      contactPhone: payload.phone,
      contactEmail: payload.email,
      address: payload.address,
      householdSize: payload.householdSize,
      monthlyIncome: payload.monthlyIncome,
      details: payload.householdNote?.trim() || 'Hồ sơ đăng ký trực tuyến.',
      documents: applicationDocuments(payload, id),
    });
    return normalizeApplication(response.data);
  },

  async transitionApplication(id: string, payload: ApplicationTransitionPayload) {
    const response = await workflowApiClient.post(
      `/applications/${encodeURIComponent(id)}/transition`,
      payload,
    );
    return normalizeApplication(response.data);
  },

  async getNotifications(params: { read?: boolean; page?: number; pageSize?: number } = {}) {
    const response = await workflowApiClient.get('/notifications', {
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
    const response = await workflowApiClient.patch(`/notifications/${encodeURIComponent(id)}`, {
      read: true,
      action: 'MARK_READ',
    });
    return normalizeNotification(response.data);
  },

  async markAllNotificationsRead() {
    await workflowApiClient.patch('/notifications', { action: 'MARK_ALL_READ', read: true });
  },

  async sendChatMessage(question: string) {
    const response = await apiClient.post('/chat', { message: question, question });
    return normalizeChatResponse(response.data);
  },

  async submitFeedbackRequest(payload: SupportRequestPayload) {
    const response = await apiClient.post('/support', {
      ...payload,
      attachmentName: payload.attachment?.name ?? payload.attachmentName,
      contact: payload.contact || payload.contactEmail || payload.contactPhone,
    });
    return normalizeSupportResult(response.data);
  },

  async submitSupportRequest(
    payload: CreateBackendSupportRequestPayload,
  ): Promise<SupportRequestResult> {
    try {
      const { data } = await backendClient.post<ApiResponse<{
        id: string;
        referenceNumber?: string;
        status: string;
        submissionDate?: string;
      }>>('/support-requests', {
        category: payload.category,
        subject: payload.subject.trim(),
        description: payload.content.trim(),
      });
      const created = unwrapApiResponse(data);
      return {
        id: created.id,
        referenceNumber: created.referenceNumber,
        status: created.status,
        submissionDate: created.submissionDate,
      };
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },

  async getMySupportRequests(params: {
    page?: number;
    pageSize?: number;
  } = {}): Promise<BackendPageResult<CitizenSupportRequest>> {
    try {
      const { data } = await backendClient.get<
        ApiResponse<
          SpringPage<{
            id: string;
            referenceNumber?: string;
            category: CitizenSupportRequest['category'];
            subject: string;
            status: CitizenSupportRequest['status'];
            submissionDate?: string;
          }>
        >
      >('/support-requests/my', {
        params: {
          page: Math.max(0, (params.page ?? 1) - 1),
          size: params.pageSize ?? 10,
        },
      });
      const mapped = mapSpringPage(unwrapApiResponse(data));
      return {
        ...mapped,
        items: mapped.items.map((item) => ({
          id: item.id,
          referenceNumber: item.referenceNumber,
          category: item.category,
          subject: item.subject,
          status: item.status,
          submissionDate: item.submissionDate,
        })),
      };
    } catch (error) {
      throw normalizeBackendError(error);
    }
  },
};
