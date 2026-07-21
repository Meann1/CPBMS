import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { ProfilePage } from './AccountPages';

const server = setupServer();

function renderProfile() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ConfigProvider>
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <ProfilePage />
        </QueryClientProvider>
      </MemoryRouter>
    </ConfigProvider>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('ProfilePage Phase 1', () => {
  it('hiển thị DTO profile thật ở chế độ chỉ đọc', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Profile retrieved successfully',
          data: {
            userId: 'backend-user-1',
            name: 'Nguyễn Văn Kiểm Thử',
            email: 'profile@example.test',
            nationalId: 'TEST-NATIONAL-ID',
            phone: '0000000000',
            fullAddress: 'Địa chỉ dữ liệu thử nghiệm',
            status: 'ACTIVE',
            role: 'Citizen',
            dob: '1990-01-01',
            nationalIdVerified: true,
          },
        }),
      ),
    );

    renderProfile();

    expect(await screen.findByText('Nguyễn Văn Kiểm Thử')).toBeInTheDocument();
    expect(screen.getByText('profile@example.test')).toBeInTheDocument();
    expect(screen.getByText('Công dân')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
  });

  it('có trạng thái lỗi và retry khi GET profile thất bại', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 500, message: 'Server error' }, { status: 500 }),
      ),
    );

    renderProfile();

    expect(await screen.findByText('Không thể tải hồ sơ cá nhân từ hệ thống.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });
});
