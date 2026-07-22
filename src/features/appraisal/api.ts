import { workflowApiClient } from '../../services/api/client';
import {
  appraisalApplication,
  appraisalDashboard,
  appraisalList,
  type AppraisalApplication,
  type AppraisalList,
} from './model';

export interface AppraisalQuery {
  search?: string;
  status?: string;
  workflowStage?: string;
  page?: number;
  pageSize?: number;
  history?: boolean;
}

export interface AppraisalTransition {
  action:
    'SAVE_APPRAISAL' | 'REQUEST_SUPPLEMENT_AT_APPRAISAL' | 'REJECT_AT_APPRAISAL' | 'SUBMIT_TO_HEAD';
  reason?: string;
  deadline?: string;
  requiredDocuments?: string[];
  payload?: Record<string, unknown>;
}

export const appraisalApi = {
  async dashboard() {
    const response = await workflowApiClient.get('/dashboard/appraisal');
    return appraisalDashboard(response.data);
  },
  async applications(query: AppraisalQuery = {}): Promise<AppraisalList> {
    const response = await workflowApiClient.get('/applications', {
      params: {
        queue: 'appraisal',
        scope: 'appraisal',
        q: query.search,
        stage: query.workflowStage,
        status: query.status,
        history: query.history,
        page: query.page,
        pageSize: query.pageSize,
      },
    });
    return appraisalList(response.data);
  },
  async application(id: string): Promise<AppraisalApplication> {
    const response = await workflowApiClient.get(`/applications/${id}`, {
      params: { context: 'appraisal' },
    });
    return appraisalApplication(response.data);
  },
  async transition(id: string, input: AppraisalTransition): Promise<AppraisalApplication> {
    const response = await workflowApiClient.post(`/applications/${id}/transition`, input);
    return appraisalApplication(response.data);
  },
};
