import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BackendApiError } from '../../services/api/backendContracts';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { citizenApi } from './api';
import type { SupportRequestCategory } from './types';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('citizen support real Backend API', () => {
  it('maps content to description and sends an exact Backend category', async () => {
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/support-requests`, async ({ request }) => {
        expect(request.headers.get('authorization')).toBeNull();
        expect(await request.json()).toEqual({
          category: 'TECHNICAL_ISSUE',
          subject: 'Không mở được trang',
          description: 'Trang hỗ trợ hiển thị lỗi khi tôi truy cập.',
        });
        return HttpResponse.json({
          code: 200,
          message: 'Created',
          data: {
            id: 'sr-1',
            referenceNumber: 'SR-20260723-ABC123',
            status: 'PENDING',
            submissionDate: '2026-07-23',
          },
        });
      }),
    );

    await expect(
      citizenApi.submitSupportRequest({
        category: 'TECHNICAL_ISSUE',
        subject: ' Không mở được trang ',
        content: ' Trang hỗ trợ hiển thị lỗi khi tôi truy cập. ',
      }),
    ).resolves.toEqual({
      id: 'sr-1',
      referenceNumber: 'SR-20260723-ABC123',
      status: 'PENDING',
      submissionDate: '2026-07-23',
    });
  });

  it('maps the Spring content own-list and re-reads the created request', async () => {
    const rows = [
      {
        id: 'sr-created',
        referenceNumber: 'SR-1',
        category: 'APPLICATION_GUIDANCE',
        subject: 'Hướng dẫn hồ sơ',
        status: 'PENDING',
        submissionDate: '2026-07-23',
      },
    ];
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/support-requests/my`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('page')).toBe('0');
        expect(url.searchParams.get('size')).toBe('10');
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            content: rows,
            number: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
          },
        });
      }),
    );

    const result = await citizenApi.getMySupportRequests({ page: 1, pageSize: 10 });
    expect(result.items).toContainEqual(expect.objectContaining({ id: 'sr-created' }));
  });

  it.each([
    ['SUPPORT', 'Unsupported category'],
    ['COMPLAINT', 'Unsupported category'],
  ])('surfaces Backend 400 for invalid category %s', async (category, message) => {
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/support-requests`, () =>
        HttpResponse.json({ code: 400, message }, { status: 400 }),
      ),
    );
    await expect(
      citizenApi.submitSupportRequest({
        category: category as SupportRequestCategory,
        subject: 'Invalid',
        content: 'Invalid category payload',
      }),
    ).rejects.toMatchObject({ status: 400, message } satisfies Partial<BackendApiError>);
  });

  it('surfaces missing-description validation instead of using mock data', async () => {
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/support-requests`, () =>
        HttpResponse.json(
          { code: 400, message: 'Description is required', data: { description: '' } },
          { status: 400 },
        ),
      ),
    );
    await expect(
      citizenApi.submitSupportRequest({
        category: 'POLICY_CLARIFICATION',
        subject: 'Need clarification',
        content: '',
      }),
    ).rejects.toMatchObject({ status: 400, message: 'Description is required' });
  });

  it.each([401, 403])('surfaces HTTP %s for support creation', async (status) => {
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, () =>
        HttpResponse.json({ code: 401, message: 'Unauthenticated' }, { status: 401 }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/support-requests`, () =>
        HttpResponse.json(
          { code: status, message: status === 401 ? 'Unauthenticated' : 'Access denied' },
          { status },
        ),
      ),
    );
    await expect(
      citizenApi.submitSupportRequest({
        category: 'APPLICATION_GUIDANCE',
        subject: 'Need help',
        content: 'Please provide application guidance.',
      }),
    ).rejects.toMatchObject({ status });
  });
});
