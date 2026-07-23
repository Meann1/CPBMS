import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { AdminDashboardPage } from './AdminDashboardPage';
import { AuditLogDetailPage, AuditLogsPage } from './AuditPages';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderPage(ui: ReactNode, initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('real Administration pages', () => {
  it('labels Backend account metrics truthfully on the dashboard', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/dashboard`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            accounts: {
              total: 10,
              active: 6,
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
        }),
      ),
    );

    renderPage(<AdminDashboardPage />);
    expect(await screen.findByText('Tổng tài khoản')).toBeInTheDocument();
    expect(screen.getByText('Tài khoản hoạt động')).toBeInTheDocument();
    expect(screen.getByText('Tài khoản bị cấm')).toBeInTheDocument();
    expect(screen.getByText('OCR · mô phỏng')).toBeInTheDocument();
    expect(screen.queryByText(/hồ sơ quá hạn/i)).not.toBeInTheDocument();
  });

  it('renders audit values as escaped plain text and states current-role semantics', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/logs/17`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            id: 17,
            userId: 'user-1',
            actorName: 'Người kiểm thử',
            actorRole: 'Admin',
            action: 'USER_UPDATE',
            entityType: 'User',
            entityId: 'user-2',
            oldValue: '<script>window.auditUnsafe = true</script>',
            newValue: '<b>new value</b>',
            ipAddress: '127.0.0.1',
            severity: 'INFO',
            createdAt: '2026-07-23T10:00:00',
          },
        }),
      ),
    );

    const view = renderPage(
      <Routes>
        <Route path="/administration/audit-logs/:auditId" element={<AuditLogDetailPage />} />
      </Routes>,
      '/administration/audit-logs/17',
    );
    expect(
      await screen.findByText('<script>window.auditUnsafe = true</script>'),
    ).toBeInTheDocument();
    expect(screen.getByText('<b>new value</b>')).toBeInTheDocument();
    expect(screen.getByText('Vai trò hiện tại của người dùng')).toBeInTheDocument();
    expect(view.container.querySelector('script')).toBeNull();
    expect(view.container.querySelector('b')).toBeNull();
  });

  it('shows the Backend permission message for a 403 list response', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/logs`, () =>
        HttpResponse.json({ code: 403, message: 'Access denied.' }, { status: 403 }),
      ),
    );

    renderPage(<AuditLogsPage />);
    expect(await screen.findByText('Access denied.')).toBeInTheDocument();
  });

  it('shows the Backend not-found message for an unknown audit id', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/admin/logs/404`, () =>
        HttpResponse.json({ code: 404, message: 'Log not found.' }, { status: 404 }),
      ),
    );

    renderPage(
      <Routes>
        <Route path="/administration/audit-logs/:auditId" element={<AuditLogDetailPage />} />
      </Routes>,
      '/administration/audit-logs/404',
    );
    expect(await screen.findByText('Log not found.')).toBeInTheDocument();
  });
});
