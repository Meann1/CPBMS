import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { SupportPage } from './pages/SupportPage';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderSupportPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SupportPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('real Citizen support page', () => {
  it('prevents duplicate submission and refreshes the own-list with the created row', async () => {
    const rows: Array<Record<string, unknown>> = [];
    let postCount = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/support-requests/my`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            content: rows,
            number: 0,
            size: 10,
            totalElements: rows.length,
            totalPages: rows.length ? 1 : 0,
          },
        }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/support-requests`, async ({ request }) => {
        postCount += 1;
        const body = (await request.json()) as {
          category: string;
          subject: string;
          description: string;
        };
        await delay(80);
        const created = {
          id: 'support-created-1',
          referenceNumber: 'SR-20260723-TEST01',
          category: body.category,
          subject: body.subject,
          status: 'PENDING',
          submissionDate: '2026-07-23',
        };
        rows.splice(0, rows.length, created);
        return HttpResponse.json({ code: 200, message: 'Created', data: created });
      }),
    );

    renderSupportPage();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Tiêu đề'), 'Cần hướng dẫn hồ sơ');
    await user.type(
      screen.getByLabelText('Nội dung chi tiết'),
      'Tôi cần hướng dẫn chuẩn bị tài liệu cho hồ sơ.',
    );
    const submit = screen.getByRole('button', { name: /Gửi yêu cầu/ });
    await user.dblClick(submit);

    expect(await screen.findByText('Đã gửi yêu cầu hỗ trợ')).toBeInTheDocument();
    expect(screen.getByText(/Số tham chiếu:/)).toHaveTextContent('SR-20260723-TEST01');
    expect(await screen.findByText('support-created-1')).toBeInTheDocument();
    expect(postCount).toBe(1);
  });

  it('shows 403 without silently displaying mock rows', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/support-requests/my`, () =>
        HttpResponse.json({ code: 403, message: 'Access denied.' }, { status: 403 }),
      ),
    );
    renderSupportPage();
    expect(await screen.findByText('Access denied.')).toBeInTheDocument();
    expect(screen.queryByText('SR-MOCK')).not.toBeInTheDocument();
  });
});
