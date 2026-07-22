import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { MOCK_API_BASE_URL } from '../../services/api/apiConfig';
import { citizenApi } from './api';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('citizen application API', () => {
  it('updates an existing draft through PATCH and preserves its canonical ID', async () => {
    server.use(
      http.patch(
        `${MOCK_API_BASE_URL}/applications/:applicationId`,
        async ({ params, request }) => {
          expect(params.applicationId).toBe('draft-ui-test');
          expect(await request.json()).toMatchObject({
            policyId: 'policy-btxh-001',
            citizenName: 'Người Được Đăng Ký',
            citizenId: 'BENEFICIARY-001',
            dateOfBirth: '1995-03-12',
            contactPhone: '0901234567',
            address: 'Thôn mới, Xã Minh Tân',
            details: 'Hoàn cảnh đã cập nhật.',
          });
          return HttpResponse.json({
            data: {
              id: params.applicationId,
              code: 'HS-DRAFT-UI',
              citizenName: 'Người Được Đăng Ký',
              citizenId: 'BENEFICIARY-001',
              policyId: 'policy-btxh-001',
              policyName: 'Trợ giúp xã hội thường xuyên',
              publicStatus: 'DRAFT',
              workflowStage: 'DRAFT',
              dateOfBirth: '1995-03-12',
              contactPhone: '0901234567',
              address: 'Thôn mới, Xã Minh Tân',
              details: 'Hoàn cảnh đã cập nhật.',
              documents: [],
              history: [],
            },
          });
        },
      ),
    );

    const application = await citizenApi.updateApplication('draft-ui-test', {
      policyId: 'policy-btxh-001',
      fullName: 'Người Được Đăng Ký',
      citizenId: 'BENEFICIARY-001',
      dateOfBirth: '1995-03-12',
      phone: '0901234567',
      email: 'citizen@demo.example',
      address: 'Thôn mới, Xã Minh Tân',
      householdSize: 3,
      monthlyIncome: 1_500_000,
      householdNote: 'Hoàn cảnh đã cập nhật.',
      submissionChannel: 'ONLINE',
      documents: [],
    });

    expect(application).toMatchObject({
      id: 'draft-ui-test',
      applicantName: 'Người Được Đăng Ký',
      citizenId: 'BENEFICIARY-001',
      policyId: 'policy-btxh-001',
      status: 'DRAFT',
      dateOfBirth: '1995-03-12',
      householdNote: 'Hoàn cảnh đã cập nhật.',
    });
  });

  it('uses the canonical singular transition endpoint', async () => {
    server.use(
      http.post(
        `${MOCK_API_BASE_URL}/applications/:applicationId/transition`,
        async ({ params, request }) => {
          expect(params.applicationId).toBe('application-ui-test');
          expect(await request.json()).toEqual({ action: 'SUBMIT_APPLICATION' });
          return HttpResponse.json({
            data: {
              id: params.applicationId,
              code: 'HS-UI-TEST',
              policyId: 'policy-ncc-002',
              policyName: 'Chính sách kiểm thử',
              publicStatus: 'SUBMITTED',
              workflowStage: 'INTAKE',
              documents: [],
              history: [],
            },
          });
        },
      ),
    );

    const application = await citizenApi.transitionApplication('application-ui-test', {
      action: 'SUBMIT_APPLICATION',
    });

    expect(application).toMatchObject({
      id: 'application-ui-test',
      status: 'SUBMITTED',
      workflowStage: 'INTAKE',
    });
  });
});
