import { workflowApiClient } from '../../services/api/client';
import { recordsApplication, recordsList } from './model';

export type RecordsAction =
  | 'ISSUE_DECISION'
  | 'PUBLISH_RESULT'
  | 'ARCHIVE_APPLICATION'
  | 'RETRACT_DECISION'
  | 'CREATE_DECISION_DRAFT';

export const recordsApi = {
  async dashboard() {
    const response = await workflowApiClient.get('/dashboard/records');
    const payload = response.data?.data ?? response.data ?? {};
    return {
      metrics: Array.isArray(payload.metrics)
        ? payload.metrics
        : [
            {
              key: 'issue',
              label: 'Chờ ban hành',
              value: Number(payload.awaitingIssue ?? payload.pending ?? 0),
            },
            {
              key: 'publish',
              label: 'Chờ công bố',
              value: Number(payload.awaitingPublication ?? payload.pending ?? 0),
            },
            {
              key: 'archive',
              label: 'Chờ lưu trữ',
              value: Number(payload.awaitingArchive ?? payload.overdue ?? 0),
            },
            {
              key: 'archived',
              label: 'Đã hoàn tất',
              value: Number(payload.archived ?? payload.completed ?? 0),
            },
          ],
      recent: recordsList(payload.recentApplications ?? payload.recent ?? []).items,
    };
  },
  async applications(params: Record<string, unknown> = {}) {
    const response = await workflowApiClient.get('/applications', {
      params: {
        scope: 'records',
        queue: 'records',
        q: params.search ?? params.q,
        stage: params.workflowStage ?? params.stage,
        status: params.status ?? params.documentStatus,
        page: params.page,
        pageSize: params.pageSize,
      },
    });
    return recordsList(response.data);
  },
  async application(id: string) {
    const response = await workflowApiClient.get(`/applications/${id}`, {
      params: { context: 'records' },
    });
    return recordsApplication(response.data);
  },
  async transition(id: string, action: RecordsAction, payload: Record<string, unknown> = {}) {
    const response = await workflowApiClient.post(`/applications/${id}/transition`, {
      action,
      ...payload,
    });
    return recordsApplication(response.data);
  },
};
