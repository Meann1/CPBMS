import { workflowApiClient } from '../../services/api/client';
import { finalApplication, finalList } from './model';

export type LeaderAction =
  'FINAL_APPROVE' | 'REJECT_AS_FINAL' | 'RETURN_FOR_REREVIEW' | 'SIGN_DECISION';

export const leaderApi = {
  async dashboard() {
    const response = await workflowApiClient.get('/dashboard/commune-leader');
    const payload = response.data?.data ?? response.data ?? {};
    return {
      metrics: Array.isArray(payload.metrics)
        ? payload.metrics
        : [
            {
              key: 'pending',
              label: 'Chờ phê duyệt cuối',
              value: Number(payload.pendingApplications ?? payload.pending ?? 0),
            },
            {
              key: 'approved',
              label: 'Đã phê duyệt',
              value: Number(payload.approvedApplications ?? payload.completed ?? 0),
            },
            {
              key: 'signing',
              label: 'Cần xử lý',
              value: Number(payload.signingApplications ?? payload.pending ?? 0),
            },
            {
              key: 'signed',
              label: 'Tổng hồ sơ liên quan',
              value: Number(payload.signedApplications ?? payload.total ?? 0),
            },
          ],
      recent: finalList(payload.recentApplications ?? payload.recent ?? []).items,
    };
  },
  async applications(params: Record<string, unknown> = {}) {
    const response = await workflowApiClient.get('/applications', {
      params: {
        queue: 'commune-leader',
        scope: 'commune-leader',
        q: params.search ?? params.q,
        stage: params.workflowStage ?? params.stage,
        status: params.status,
        page: params.page,
        pageSize: params.pageSize,
      },
    });
    return finalList(response.data);
  },
  async application(id: string) {
    const response = await workflowApiClient.get(`/applications/${id}`, {
      params: { context: 'commune-leader' },
    });
    return finalApplication(response.data);
  },
  async transition(id: string, action: LeaderAction, payload: Record<string, unknown> = {}) {
    const response = await workflowApiClient.post(`/applications/${id}/transition`, {
      action,
      ...payload,
    });
    return finalApplication(response.data);
  },
};
