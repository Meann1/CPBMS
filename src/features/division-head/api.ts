import { apiClient, workflowApiClient } from '../../services/api/client';
import {
  benefitRule,
  benefitRuleList,
  headApplication,
  headApplicationList,
  policyList,
  policyRecord,
  type BenefitRuleRecord,
  type HeadApplication,
  type PolicyRecord,
} from './model';

export interface PolicyInput {
  code: string;
  name: string;
  category: string;
  effectiveDate: string;
  expiryDate?: string;
  legalBasis: string;
  applicableArea: string;
  description: string;
}

export interface BenefitRuleInput {
  policyId: string;
  name: string;
  formula: string;
  rate: number;
  effectiveDate: string;
  status: string;
}

export const divisionHeadApi = {
  async dashboard() {
    const response = await workflowApiClient.get('/dashboard/division-head');
    const payload = response.data?.data ?? response.data ?? {};
    return {
      metrics: Array.isArray(payload.metrics)
        ? payload.metrics
        : [
            {
              key: 'pending',
              label: 'Chờ rà soát',
              value: Number(payload.pendingApplications ?? payload.pending ?? 0),
            },
            {
              key: 'forwarded',
              label: 'Đã trình Lãnh đạo xã',
              value: Number(payload.forwardedApplications ?? payload.completed ?? 0),
            },
            {
              key: 'rejected',
              label: 'Đã từ chối',
              value: Number(payload.rejectedApplications ?? payload.rejected ?? 0),
            },
            {
              key: 'policies',
              label: 'Tổng hồ sơ liên quan',
              value: Number(payload.activePolicies ?? payload.total ?? 0),
            },
          ],
      recent: headApplicationList(payload.recentApplications ?? payload.recent ?? []).items,
    };
  },
  async applications(params: Record<string, unknown> = {}) {
    const response = await workflowApiClient.get('/applications', {
      params: {
        queue: 'division-head',
        scope: 'division-head',
        q: params.search ?? params.q,
        stage: params.workflowStage ?? params.stage,
        status: params.status,
        page: params.page,
        pageSize: params.pageSize,
      },
    });
    return headApplicationList(response.data);
  },
  async application(id: string): Promise<HeadApplication> {
    const response = await workflowApiClient.get(`/applications/${id}`, {
      params: { context: 'division-head' },
    });
    return headApplication(response.data);
  },
  async transition(
    id: string,
    action: 'REJECT_AS_HEAD' | 'SUBMIT_TO_COMMUNE_LEADER',
    payload: Record<string, unknown>,
  ) {
    const response = await workflowApiClient.post(`/applications/${id}/transition`, {
      action,
      ...payload,
    });
    return headApplication(response.data);
  },
  async policies(params: Record<string, unknown> = {}) {
    const response = await apiClient.get('/policies', {
      params: { scope: 'administration', ...params },
    });
    return policyList(response.data);
  },
  async policy(id: string): Promise<PolicyRecord> {
    const response = await apiClient.get(`/policies/${id}`);
    return policyRecord(response.data);
  },
  async savePolicy(input: PolicyInput, id?: string): Promise<PolicyRecord> {
    const response = id
      ? await apiClient.patch(`/policies/${id}`, input)
      : await apiClient.post('/policies', input);
    return policyRecord(response.data);
  },
  async publishPolicy(id: string): Promise<PolicyRecord> {
    const response = await apiClient.post(`/policies/${id}/publication`, { action: 'PUBLISH' });
    return policyRecord(response.data);
  },
  async benefitRules(policyId?: string): Promise<BenefitRuleRecord[]> {
    const response = await apiClient.get('/policies/benefit-rules', { params: { policyId } });
    return benefitRuleList(response.data);
  },
  async saveBenefitRule(input: BenefitRuleInput): Promise<BenefitRuleRecord> {
    const response = await apiClient.post('/policies/benefit-rules', input);
    return benefitRule(response.data);
  },
};
