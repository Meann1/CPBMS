import { workflowApiClient } from '../../services/api/client';
import {
  normalizeApplication,
  normalizeDashboard,
  normalizeList,
  unwrapPayload,
  type ApplicationList,
  type ApplicationQuery,
  type ApplicationRecord,
  type DashboardData,
  type IntakeInput,
  type OcrResult,
  type TransitionInput,
  type UnknownRecord,
} from './model';

function encodeDocument(file: File, description: string) {
  return {
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    description,
  };
}

export const receptionApi = {
  async dashboard(): Promise<DashboardData> {
    const response = await workflowApiClient.get('/dashboard/reception');
    return normalizeDashboard(response.data);
  },

  async applications(query: ApplicationQuery = {}): Promise<ApplicationList> {
    const response = await workflowApiClient.get('/applications', {
      params: {
        scope: 'reception',
        queue: 'intake',
        q: query.search,
        stage: query.workflowStage,
        status: query.status,
        page: query.page,
        pageSize: query.pageSize,
      },
    });
    return normalizeList(response.data);
  },

  async application(id: string): Promise<ApplicationRecord> {
    const response = await workflowApiClient.get(`/applications/${id}`);
    return normalizeApplication(unwrapPayload(response.data));
  },

  async createIntake(input: IntakeInput): Promise<ApplicationRecord> {
    const response = await workflowApiClient.post('/applications', {
      ...input,
      contactPhone: input.phone,
      details: input.notes?.trim() || 'Hồ sơ được tiếp nhận tại quầy.',
      submissionChannel: 'IN_PERSON',
      mode: 'INTAKE',
      submit: true,
    });
    return normalizeApplication(unwrapPayload(response.data));
  },

  async transition(id: string, input: TransitionInput): Promise<ApplicationRecord> {
    const response = await workflowApiClient.post(`/applications/${id}/transition`, input);
    return normalizeApplication(unwrapPayload(response.data));
  },

  async uploadDocument(id: string, file: File, description: string): Promise<ApplicationRecord> {
    const response = await workflowApiClient.post(
      `/applications/${id}/documents`,
      encodeDocument(file, description),
    );
    return normalizeApplication(unwrapPayload(response.data));
  },

  async runOcr(applicationId: string, file: File): Promise<OcrResult> {
    const response = await workflowApiClient.post('/ocr', {
      applicationId,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    });
    const payload = unwrapPayload<UnknownRecord>(response.data);
    return {
      jobId: String(payload.jobId ?? payload.id ?? `ocr-${Date.now()}`),
      status: (payload.status as OcrResult['status']) ?? 'COMPLETED',
      confidence: typeof payload.confidence === 'number' ? payload.confidence : undefined,
      extracted: (payload.extracted ?? payload.result ?? {}) as Record<string, string>,
      message: typeof payload.message === 'string' ? payload.message : undefined,
    };
  },

  async confirmOcr(applicationId: string, result: OcrResult): Promise<ApplicationRecord> {
    return receptionApi.transition(applicationId, {
      action: 'CONFIRM_OCR',
      payload: { jobId: result.jobId, extracted: result.extracted, confidence: result.confidence },
    });
  },
};
