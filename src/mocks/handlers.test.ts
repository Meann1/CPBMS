import type { DefaultBodyType, StrictRequest } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { BACKEND_API_BASE_URL } from '../services/api/backendClient';
import type {
  ApiErrorResponse,
  Application,
  Beneficiary,
  InboundReceipt,
  ItemAllocationPlan,
  ItemDistribution,
  PaginatedResponse,
  Policy,
  User,
} from '../shared/types/domain';
import {
  clearMockAuthPrincipal,
  getMockAuthPrincipal,
  setMockAuthPrincipal,
} from './authBridge';
import { createSeedDatabase } from './data/seed';
import { handlers } from './handlers';
import { mockStore } from './store/mockStore';

const server = setupServer(...handlers);
const ORIGIN = window.location.origin;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

const request = async <T>(path: string, options: RequestOptions = {}) => {
  const response = await fetch(`${ORIGIN}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const payload = (await response.json()) as T;
  return { response, payload };
};

const authenticateAs = (username: string, backendUserId?: string): User => {
  const user = mockStore.getState().users.find((candidate) => candidate.username === username);
  if (!user) throw new Error(`Missing mock user fixture: ${username}`);
  setMockAuthPrincipal(backendUserId ?? user.id, user.role);
  return user;
};

const transition = (applicationId: string, body: Record<string, unknown>) =>
  request<{ data: Application }>(`/api/applications/${applicationId}/transitions`, {
    method: 'POST',
    body,
  });

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  clearMockAuthPrincipal();
  server.resetHandlers();
});
afterAll(() => server.close());

beforeEach(() => {
  localStorage.clear();
  mockStore.reset();
  clearMockAuthPrincipal();
});

describe('hybrid MSW Backend passthrough', () => {
  it.each([
    ['PUT', '/users/profile'],
    ['GET', '/provinces'],
    ['GET', '/provinces/01/wards'],
  ] as const)('bypass đúng %s %s tới Backend thật', async (method, path) => {
    const url = `${BACKEND_API_BASE_URL}${path}`;
    const request = new Request(url, { method }) as StrictRequest<DefaultBodyType>;
    let handler: (typeof handlers)[number] | undefined;
    for (const candidate of handlers) {
      if (await candidate.test({ request })) {
        handler = candidate;
        break;
      }
    }
    expect(handler).toBeDefined();

    const result = await handler?.run({ request, requestId: `${method}-${path}-passthrough-test` });

    expect(result?.response?.headers.get('x-msw-intention')).toBe('passthrough');
  });
});

describe('mock authentication and API authorization', () => {
  it('allows anonymous users to read active published policies', async () => {
    const result = await request<PaginatedResponse<Policy>>('/api/policies');

    expect(result.response.status).toBe(200);
    expect(result.payload.data.length).toBeGreaterThan(0);
    expect(
      result.payload.data.every((policy) => policy.status === 'ACTIVE' && policy.published),
    ).toBe(true);
  });

  it('uses the in-memory principal and supports a Backend user id that differs from mock fixtures', async () => {
    const anonymous = await request<ApiErrorResponse>('/api/beneficiaries');
    expect(anonymous.response.status).toBe(401);
    expect(anonymous.payload.code).toBe('AUTH_REQUIRED');

    const management = authenticateAs('management', 'backend-management-user');
    expect(getMockAuthPrincipal()).toEqual({
      authenticated: true,
      userId: 'backend-management-user',
      role: management.role,
    });

    const authenticated = await request<{ data: Beneficiary[] }>('/api/beneficiaries');
    expect(authenticated.response.status).toBe(200);

    clearMockAuthPrincipal();
    const cleared = await request<ApiErrorResponse>('/api/beneficiaries');
    expect(cleared.response.status).toBe(401);
    expect(cleared.payload.code).toBe('AUTH_REQUIRED');
  });

  it('requires authentication and enforces concrete-role separation at the API boundary', async () => {
    const anonymous = await request<ApiErrorResponse>('/api/beneficiaries');
    expect(anonymous.response.status).toBe(401);
    expect(anonymous.payload.code).toBe('AUTH_REQUIRED');

    authenticateAs('appraisal');
    const appraisalActingAsHead = await transition('app-head', {
      action: 'SUBMIT_TO_COMMUNE_LEADER',
      headOpinion: 'KhÃ´ng Ä‘Æ°á»£c phÃ©p.',
    });
    expect(appraisalActingAsHead.response.status).toBe(403);

    authenticateAs('head');
    const headSigning = await transition('app-signing', { action: 'SIGN_DECISION' });
    expect(headSigning.response.status).toBe(403);

    authenticateAs('leader');
    const leaderConfiguringPolicy = await request<ApiErrorResponse>('/api/benefit-rules', {
      method: 'POST',
      body: {
        policyId: 'policy-btxh-001',
        code: 'RULE-DENIED',
        name: 'Quy táº¯c khÃ´ng Ä‘Æ°á»£c phÃ©p',
        formula: 'baseRate',
        supportLevel: 1,
      },
    });
    expect(leaderConfiguringPolicy.response.status).toBe(403);
    expect(leaderConfiguringPolicy.payload).toMatchObject({
      code: 'FORBIDDEN',
      messageId: 'MSG-03',
    });
  });
});

describe('application workflow handlers', () => {
  it('persists the complete reception-to-archive chain with role-attributed history', async () => {
    authenticateAs('reception');
    const toAppraisal = await transition('app-intake', {
      action: 'TRANSFER_TO_APPRAISAL',
      comment: 'Há»“ sÆ¡ Ä‘á»§ Ä‘iá»u kiá»‡n chuyá»ƒn tháº©m Ä‘á»‹nh.',
    });
    expect(toAppraisal.response.status).toBe(200);
    expect(toAppraisal.payload.data).toMatchObject({
      workflowStage: 'APPRAISAL',
      publicStatus: 'UNDER_REVIEW',
      currentHandlerRole: 'APPRAISAL_OFFICER',
    });

    const invalidRepeat = await transition('app-intake', {
      action: 'TRANSFER_TO_APPRAISAL',
    });
    expect(invalidRepeat.response.status).toBe(409);
    expect((invalidRepeat.payload as unknown as ApiErrorResponse).code).toBe('INVALID_TRANSITION');

    const calculation = createSeedDatabase().applications.find(
      (application) => application.id === 'app-head',
    )?.calculation;
    expect(calculation).toBeDefined();

    authenticateAs('appraisal');
    const toHead = await transition('app-intake', {
      action: 'SUBMIT_TO_HEAD',
      appraisalConclusion: 'ELIGIBLE',
      appraisalNote: 'Äá»§ Ä‘iá»u kiá»‡n theo quy táº¯c hiá»‡n hÃ nh.',
      calculation,
    });
    expect(toHead.response.status).toBe(200);
    expect(toHead.payload.data).toMatchObject({
      workflowStage: 'HEAD_REVIEW',
      currentHandlerRole: 'HEAD_OF_DIVISION',
    });

    authenticateAs('head');
    const toLeader = await transition('app-intake', {
      action: 'SUBMIT_TO_COMMUNE_LEADER',
      headOpinion: 'Äá»“ng Ã½ káº¿t quáº£ tháº©m Ä‘á»‹nh vÃ  trÃ¬nh lÃ£nh Ä‘áº¡o xÃ£.',
    });
    expect(toLeader.response.status).toBe(200);
    expect(toLeader.payload.data.workflowStage).toBe('FINAL_APPROVAL');

    authenticateAs('leader');
    const approved = await transition('app-intake', { action: 'FINAL_APPROVE' });
    expect(approved.response.status).toBe(200);
    expect(approved.payload.data).toMatchObject({
      workflowStage: 'SIGNING',
      publicStatus: 'APPROVED',
    });

    const signed = await transition('app-intake', { action: 'SIGN_DECISION' });
    expect(signed.response.status).toBe(200);
    expect(signed.payload.data).toMatchObject({
      workflowStage: 'RECORDS_ISSUANCE',
      currentHandlerRole: 'RECORDS_CLERK',
    });
    expect(signed.payload.data.decisionDocumentId).toBeTruthy();

    authenticateAs('records');
    const issued = await transition('app-intake', { action: 'ISSUE_DECISION' });
    expect(issued.response.status).toBe(200);
    expect(issued.payload.data).toMatchObject({
      workflowStage: 'RESULT_PUBLICATION',
      publicStatus: 'DECISION_ISSUED',
    });

    const published = await transition('app-intake', { action: 'PUBLISH_RESULT' });
    expect(published.response.status).toBe(200);
    expect(published.payload.data.resultPublishedAt).toBeTruthy();

    const archived = await transition('app-intake', {
      action: 'ARCHIVE_APPLICATION',
    });
    expect(archived.response.status).toBe(200);
    expect(archived.payload.data).toMatchObject({
      workflowStage: 'ARCHIVED',
      publicStatus: 'ARCHIVED',
      currentHandlerRole: null,
    });

    const expectedHistory = [
      ['TRANSFER_TO_APPRAISAL', 'RECEPTION_OFFICER'],
      ['SUBMIT_TO_HEAD', 'APPRAISAL_OFFICER'],
      ['SUBMIT_TO_COMMUNE_LEADER', 'HEAD_OF_DIVISION'],
      ['FINAL_APPROVE', 'COMMUNE_LEADER'],
      ['SIGN_DECISION', 'COMMUNE_LEADER'],
      ['ISSUE_DECISION', 'RECORDS_CLERK'],
      ['PUBLISH_RESULT', 'RECORDS_CLERK'],
      ['ARCHIVE_APPLICATION', 'RECORDS_CLERK'],
    ];
    expect(
      archived.payload.data.history
        .slice(-expectedHistory.length)
        .map((entry) => [entry.action, entry.actorRole]),
    ).toEqual(expectedHistory);

    const persisted = mockStore
      .getState()
      .applications.find((application) => application.id === 'app-intake');
    const decision = mockStore
      .getState()
      .officialDocuments.find((document) => document.id === persisted?.decisionDocumentId);
    expect(persisted?.workflowStage).toBe('ARCHIVED');
    expect(decision?.status).toBe('ARCHIVED');
  });
});

describe('beneficiary and donor-resource handlers', () => {
  it('requires evidence for status changes and records the beneficiary history', async () => {
    authenticateAs('management');

    const missingEvidence = await request<ApiErrorResponse>('/api/beneficiaries/beneficiary-002', {
      method: 'PATCH',
      body: { status: 'ACTIVE', reason: 'Äá»§ Ä‘iá»u kiá»‡n khá»Ÿi Ä‘á»™ng láº¡i.' },
    });
    expect(missingEvidence.response.status).toBe(422);
    expect(missingEvidence.payload.code).toBe('STATUS_EVIDENCE_REQUIRED');

    const updated = await request<{ data: Beneficiary }>('/api/beneficiaries/beneficiary-002', {
      method: 'PATCH',
      body: {
        status: 'ACTIVE',
        reason: 'Äá»§ Ä‘iá»u kiá»‡n khá»Ÿi Ä‘á»™ng láº¡i.',
        effectiveDate: '2026-07-13',
        evidence: 'bien-ban-demo.pdf',
      },
    });
    expect(updated.response.status).toBe(200);
    expect(updated.payload.data.status).toBe('ACTIVE');
    expect(updated.payload.data.benefitHistory.at(-1)).toMatchObject({
      type: 'STATUS_CHANGE',
      sourceReference: 'bien-ban-demo.pdf',
    });
  });

  it('posts inventory receipts, reserves stock, distributes items, and confirms delivery', async () => {
    authenticateAs('management');
    const initialItem = mockStore.getState().supportItems.find((item) => item.id === 'item-rice');
    const initialHistoryLength =
      mockStore.getState().beneficiaries.find((item) => item.id === 'beneficiary-001')
        ?.benefitHistory.length ?? 0;
    expect(initialItem).toBeDefined();

    const createdReceipt = await request<{ data: InboundReceipt }>('/api/inbound-receipts', {
      method: 'POST',
      body: {
        itemId: 'item-rice',
        sponsorId: 'sponsor-001',
        quantity: 25,
        evidenceName: 'phieu-giao-demo.pdf',
        receivedDate: '2026-07-13',
      },
    });
    expect(createdReceipt.response.status).toBe(201);
    expect(createdReceipt.payload.data.status).toBe('DRAFT');

    const posted = await request<{ message: string }>(
      `/api/inbound-receipts/${createdReceipt.payload.data.id}/post`,
      { method: 'POST' },
    );
    expect(posted.response.status).toBe(200);
    let item = mockStore.getState().supportItems.find((candidate) => candidate.id === 'item-rice');
    expect(item).toMatchObject({
      onHand: initialItem!.onHand + 25,
      available: initialItem!.available + 25,
    });

    const plan = await request<{ data: ItemAllocationPlan }>('/api/allocation-plans', {
      method: 'POST',
      body: {
        itemId: 'item-rice',
        beneficiaryId: 'beneficiary-001',
        plannedQuantity: 10,
        plannedDate: '2026-07-14',
      },
    });
    expect(plan.response.status).toBe(201);
    item = mockStore.getState().supportItems.find((candidate) => candidate.id === 'item-rice');
    expect(item).toMatchObject({
      reserved: initialItem!.reserved + 10,
      available: initialItem!.available + 15,
    });

    const distribution = await request<{ data: ItemDistribution }>('/api/distributions', {
      method: 'POST',
      body: {
        allocationPlanId: plan.payload.data.id,
        quantity: 10,
        distributionDate: '2026-07-15',
      },
    });
    expect(distribution.response.status).toBe(201);
    expect(distribution.payload.data.status).toBe('DISTRIBUTED');

    const confirm = await request<{ message: string }>(
      `/api/distributions/${distribution.payload.data.id}/confirm`,
      { method: 'POST' },
    );
    expect(confirm.response.status).toBe(200);

    const state = mockStore.getState();
    expect(
      state.distributions.find((entry) => entry.id === distribution.payload.data.id)?.status,
    ).toBe('CONFIRMED');
    expect(
      state.beneficiaries.find((beneficiary) => beneficiary.id === 'beneficiary-001')
        ?.benefitHistory,
    ).toHaveLength(initialHistoryLength + 1);
  });

  it('prevents funding over-allocation and updates the available balance after a valid allocation', async () => {
    authenticateAs('management');
    const initial = mockStore
      .getState()
      .fundingRecords.find((record) => record.id === 'funding-001');
    expect(initial).toBeDefined();

    const overAllocation = await request<ApiErrorResponse>('/api/funding/funding-001/allocations', {
      method: 'POST',
      body: {
        beneficiaryId: 'beneficiary-001',
        amount: initial!.availableBalance + 1,
        purpose: 'VÆ°á»£t sá»‘ dÆ°',
      },
    });
    expect(overAllocation.response.status).toBe(409);
    expect(overAllocation.payload).toMatchObject({
      code: 'INSUFFICIENT_BALANCE',
      messageId: 'MSG-62',
    });

    const validAmount = 100_000;
    const allocated = await request<{ data: { fundingRecordId: string; amount: number } }>(
      '/api/funding/funding-001/allocations',
      {
        method: 'POST',
        body: {
          beneficiaryId: 'beneficiary-001',
          amount: validAmount,
          purpose: 'Há»— trá»£ Ä‘á»‹nh ká»³ mÃ´ phá»ng',
          allocationDate: '2026-07-13',
        },
      },
    );
    expect(allocated.response.status).toBe(201);
    expect(allocated.payload.data).toMatchObject({
      fundingRecordId: 'funding-001',
      amount: validAmount,
    });

    const persisted = mockStore
      .getState()
      .fundingRecords.find((record) => record.id === 'funding-001');
    expect(persisted?.availableBalance).toBe(initial!.availableBalance - validAmount);
  });
});
