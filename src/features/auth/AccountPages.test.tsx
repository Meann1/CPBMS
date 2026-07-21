import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider } from 'antd';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { ProfilePage } from './AccountPages';
import { AuthProvider, useAuth } from './AuthContext';
import type { UserProfileDto } from './types';

const server = setupServer();

const provinces = [
  { code: '01', name: 'Hà Nội' },
  { code: '48', name: 'Đà Nẵng' },
];

const wardsByProvince: Record<string, Array<{ code: string; name: string }>> = {
  '01': [{ code: '00001', name: 'Phường Ba Đình' }],
  '48': [{ code: '20194', name: 'Phường Hải Châu' }],
};

const profileFixture: UserProfileDto = {
  userId: 'backend-user-1',
  name: 'Nguyễn Văn Kiểm Thử',
  email: 'profile@example.test',
  nationalId: 'TEST-NATIONAL-ID',
  phone: '0901234567',
  address: 'Địa chỉ dữ liệu phiên bản cũ',
  provinceCode: '01',
  provinceName: 'Hà Nội',
  wardCode: '00001',
  wardName: 'Phường Ba Đình',
  specificAddress: 'Số 1 đường thử nghiệm',
  fullAddress: 'Số 1 đường thử nghiệm, Phường Ba Đình, Hà Nội',
  avatarUrl: 'https://assets.example.test/avatar.png',
  status: 'ACTIVE',
  role: 'Citizen',
  dob: '1995-05-20',
  nationalIdVerified: true,
  gender: true,
};

function AuthNameProbe() {
  const { user } = useAuth();
  return <output aria-label="Tên trong phiên">{user?.name ?? ''}</output>;
}

function renderProfile() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <ConfigProvider>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <AuthProvider>
              <ProfilePage />
              <AuthNameProbe />
            </AuthProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  server.use(
    http.get(`${BACKEND_API_BASE_URL}/auth/me`, () =>
      HttpResponse.json({
        code: 200,
        message: 'Success',
        data: {
          userId: 'backend-user-1',
          email: 'profile@example.test',
          name: 'Tên phiên ban đầu',
          role: 'Citizen',
        },
      }),
    ),
    http.get(`${BACKEND_API_BASE_URL}/provinces`, () =>
      HttpResponse.json({ code: 200, message: 'Success', data: provinces }),
    ),
    http.get(`${BACKEND_API_BASE_URL}/provinces/:provinceCode/wards`, ({ params }) =>
      HttpResponse.json({
        code: 200,
        message: 'Success',
        data: wardsByProvince[String(params.provinceCode)] ?? [],
      }),
    ),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

describe('ProfilePage', () => {
  it('hiển thị đầy đủ các trường profile Backend trả về', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Profile retrieved successfully',
          data: profileFixture,
        }),
      ),
    );

    renderProfile();

    expect((await screen.findAllByText('Nguyễn Văn Kiểm Thử')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Mã người dùng')).not.toBeInTheDocument();
    expect(screen.queryByText('backend-user-1')).not.toBeInTheDocument();
    expect(screen.getByText('profile@example.test')).toBeInTheDocument();
    expect(screen.getByText('Công dân')).toBeInTheDocument();
    expect(screen.queryByText('Vai trò Backend')).not.toBeInTheDocument();
    expect(screen.queryByText('Citizen')).not.toBeInTheDocument();
    expect(screen.getByText('20/05/1995')).toBeInTheDocument();
    expect(screen.getByText('0901234567')).toBeInTheDocument();
    expect(screen.getByText('TEST-NATIONAL-ID')).toBeInTheDocument();
    expect(screen.getByText('Giá trị hệ thống: true')).toBeInTheDocument();
    expect(screen.getByText('Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('Phường Ba Đình')).toBeInTheDocument();
    expect(screen.getByText('Số 1 đường thử nghiệm')).toBeInTheDocument();
    expect(screen.getByText('Số 1 đường thử nghiệm, Phường Ba Đình, Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('Địa chỉ dữ liệu phiên bản cũ')).toBeInTheDocument();
    expect(screen.queryByText('Thông tin địa chỉ')).not.toBeInTheDocument();
    expect(screen.getByText('Thông tin cá nhân')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ảnh đại diện của Nguyễn Văn Kiểm Thử' })).toBeVisible();
    expect(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ })).toBeEnabled();
  });

  it('dùng giá trị thay thế an toàn khi các trường tùy chọn bị thiếu hoặc rỗng', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Profile retrieved successfully',
          data: {
            userId: 'backend-user-1',
            email: 'profile@example.test',
            name: null,
            fullAddress: '   ',
            address: 'Địa chỉ dự phòng',
            status: 'ACTIVE',
            role: 'Citizen',
            nationalIdVerified: false,
          },
        }),
      ),
    );

    renderProfile();

    expect(await screen.findByText('Địa chỉ dự phòng')).toBeInTheDocument();
    expect(screen.getAllByText('Chưa cập nhật').length).toBeGreaterThan(0);
  });

  it('gửi payload cập nhật an toàn và đồng bộ tên vào phiên hiện tại', async () => {
    let requestBody: Record<string, unknown> | undefined;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 200, message: 'Success', data: profileFixture }),
      ),
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          code: 200,
          message: 'Profile updated successfully',
          data: {
            ...profileFixture,
            ...requestBody,
            name: 'Tên hồ sơ mới',
            phone: '0987654321',
          },
        });
      }),
    );
    const user = userEvent.setup();

    renderProfile();
    await user.click(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ }));
    await user.clear(screen.getByLabelText('Họ và tên'));
    await user.type(screen.getByLabelText('Họ và tên'), 'Tên hồ sơ mới');
    await user.clear(screen.getByLabelText('Số điện thoại'));
    await user.type(screen.getByLabelText('Số điện thoại'), '0987654321');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(requestBody).toEqual({
        name: 'Tên hồ sơ mới',
        phone: '0987654321',
      });
    });
    expect(requestBody).not.toHaveProperty('email');
    expect(requestBody).not.toHaveProperty('nationalId');
    expect(requestBody).not.toHaveProperty('gender');
    expect((await screen.findAllByText('Tên hồ sơ mới')).length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.getByLabelText('Tên trong phiên')).toHaveTextContent('Tên hồ sơ mới');
    });
  });

  it('cập nhật tỉnh và phường bằng dropdown phụ thuộc với đúng cặp code/name', async () => {
    let requestBody: Record<string, unknown> | undefined;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 200, message: 'Success', data: profileFixture }),
      ),
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          code: 200,
          message: 'Profile updated successfully',
          data: {
            ...profileFixture,
            ...requestBody,
            fullAddress: 'Số 1 đường thử nghiệm, Phường Hải Châu, Đà Nẵng',
          },
        });
      }),
    );
    const user = userEvent.setup();

    renderProfile();
    await user.click(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ }));
    await user.click(await screen.findByLabelText('Tỉnh/Thành phố'));
    await user.click(await screen.findByText('Đà Nẵng'));
    await waitFor(() => expect(screen.getByLabelText('Phường/Xã')).toBeEnabled());
    await user.click(screen.getByLabelText('Phường/Xã'));
    await user.click(await screen.findByText('Phường Hải Châu'));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(requestBody).toEqual({
        provinceCode: '48',
        provinceName: 'Đà Nẵng',
        wardCode: '20194',
        wardName: 'Phường Hải Châu',
      });
    });
    expect((await screen.findAllByText('Đà Nẵng')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Phường Hải Châu').length).toBeGreaterThan(0);
  });

  it('chặn số điện thoại sai định dạng trước khi gọi Backend', async () => {
    let updateCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 200, message: 'Success', data: profileFixture }),
      ),
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, () => {
        updateCalls += 1;
        return HttpResponse.json({ code: 200, message: 'Success', data: profileFixture });
      }),
    );
    const user = userEvent.setup();

    renderProfile();
    await user.click(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ }));
    await user.clear(screen.getByLabelText('Số điện thoại'));
    await user.type(screen.getByLabelText('Số điện thoại'), '123');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(
      await screen.findByText('Số điện thoại phải gồm 10 số bắt đầu bằng 0 hoặc +84 và 9 số.'),
    ).toBeInTheDocument();
    expect(updateCalls).toBe(0);
  });

  it('không báo thành công giả khi người dùng xóa số điện thoại', async () => {
    let updateCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 200, message: 'Success', data: profileFixture }),
      ),
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, () => {
        updateCalls += 1;
        return HttpResponse.json({ code: 200, message: 'Success', data: profileFixture });
      }),
    );
    const user = userEvent.setup();

    renderProfile();
    await user.click(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ }));
    await user.clear(screen.getByLabelText('Số điện thoại'));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(
      await screen.findByText('Hiện chưa thể xóa số điện thoại. Vui lòng nhập số hợp lệ.'),
    ).toBeInTheDocument();
    expect(updateCalls).toBe(0);
  });

  it('giữ nguyên phiên đăng nhập khi Backend từ chối cập nhật với 403', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 200, message: 'Success', data: profileFixture }),
      ),
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, () =>
        HttpResponse.json({ code: 403, message: 'Insufficient permission' }, { status: 403 }),
      ),
    );
    const user = userEvent.setup();

    renderProfile();
    await user.click(await screen.findByRole('button', { name: /Cập nhật hồ sơ/ }));
    await user.clear(screen.getByLabelText('Số điện thoại'));
    await user.type(screen.getByLabelText('Số điện thoại'), '0987654321');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(await screen.findByText('Bạn không có quyền cập nhật hồ sơ này.')).toBeInTheDocument();
    expect(screen.getByLabelText('Tên trong phiên')).toHaveTextContent('Tên phiên ban đầu');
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
