import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BackendApiError } from '../../services/api/backendContracts';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { administrationApi } from './api';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('administration real Backend API', () => {
  it('loads dashboard with recentSize=5 through the Backend host', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/dashboard`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('recentSize')).toBe('5');
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            accounts: {
              total: 9,
              active: 5,
              pendingVerification: 1,
              locked: 1,
              banned: 1,
              tempLocked: 1,
            },
            recentActivities: [],
            operational: {
              status: 'UP',
              serverTime: '2026-07-23T10:00:00',
              startedAt: '2026-07-23T00:00:00Z',
              version: '1.0',
              environment: 'DEMO',
              simulatedServices: ['OCR'],
            },
          },
        });
      }),
    );

    await expect(administrationApi.dashboard()).resolves.toMatchObject({
      accounts: { total: 9, active: 5 },
      operational: { status: 'UP' },
    });
  });

  it('maps Admin user search and 1-based FE pagination to 0-based Backend pagination', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/users`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('q')).toBe('an');
        expect(url.searchParams.get('page')).toBe('1');
        expect(url.searchParams.get('size')).toBe('10');
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            items: [
              {
                id: 'u-1',
                username: 'an',
                name: 'An',
                roleId: 2,
                roleName: 'Citizen',
                status: 'ACTIVE',
                tempLocked: false,
                email: 'an@example.test',
              },
            ],
            page: 1,
            size: 10,
            totalElements: 11,
            totalPages: 2,
          },
        });
      }),
    );

    await expect(administrationApi.users({ q: 'an', page: 2, pageSize: 10 })).resolves.toEqual({
      items: [
        {
          id: 'u-1',
          username: 'an',
          name: 'An',
          roleId: 2,
          roleName: 'Citizen',
          status: 'ACTIVE',
          tempLocked: false,
          email: 'an@example.test',
        },
      ],
      page: 2,
      pageSize: 10,
      total: 11,
      totalPages: 2,
    });
  });

  it('maps audit search and requests an integer detail id', async () => {
    let detailId = '';
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/logs`, ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get('q')).toBe('LOGIN');
        expect(url.searchParams.get('page')).toBe('0');
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: { items: [], page: 0, size: 12, totalElements: 0, totalPages: 0 },
        });
      }),
      http.get(`${BACKEND_API_BASE_URL}/admin/logs/:id`, ({ params }) => {
        detailId = String(params.id);
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            id: 17,
            userId: null,
            actorName: null,
            actorRole: null,
            action: 'LOGIN',
            entityType: 'User',
            entityId: 'u-1',
            oldValue: '<script>alert(1)</script>',
            newValue: null,
            ipAddress: '127.0.0.1',
            severity: 'INFO',
            createdAt: '2026-07-23T10:00:00',
          },
        });
      }),
    );

    await administrationApi.auditLogs({ q: 'LOGIN', page: 1, pageSize: 12 });
    const detail = await administrationApi.auditLog(17);
    expect(detailId).toBe('17');
    expect(detail.oldValue).toBe('<script>alert(1)</script>');
  });

  it('excludes sensitive fields from the Admin user UI model', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/users/:id`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            id: 'u-2',
            username: 'reader',
            name: 'Read Only',
            roleId: 1,
            roleName: 'Admin',
            email: 'reader@example.test',
            phone: null,
            position: null,
            assignedArea: null,
            status: 'ACTIVE',
            tempLocked: false,
            lockedUntil: null,
            failedLoginAttempts: 0,
            lastLoginAt: null,
            dob: null,
            gender: null,
            nationalIdVerified: true,
            createdAt: '2026-07-23',
            updatedAt: '2026-07-23',
            password: 'must-not-leak',
            accessToken: 'must-not-leak',
          },
        }),
      ),
    );

    const user = await administrationApi.user('u-2');
    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('accessToken');
  });

  it.each([
    [400, 'Invalid page'],
    [403, 'Access denied'],
    [404, 'User not found'],
  ])('normalizes HTTP %s without falling back to /api', async (status, message) => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/users`, () =>
        HttpResponse.json({ code: status, message }, { status }),
      ),
    );

    await expect(administrationApi.users({ page: 1 })).rejects.toMatchObject({
      status,
      message,
    } satisfies Partial<BackendApiError>);
  });
});
