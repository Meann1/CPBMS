import { App as AntdApp, ConfigProvider } from 'antd';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ProtectedRoute } from '../../app/router/RouteGuards';
import { handlers } from '../../mocks/handlers';
import { mockStore } from '../../mocks/store/mockStore';
import { SESSION_TOKEN_KEY } from '../../services/api/client';
import { MESSAGES } from '../../shared/constants/messages';
import type { AuthSession, Permission, SystemRole } from '../../shared/types/domain';
import { AuthProvider } from './AuthContext';
import { LoginPage, RegisterPage } from './AuthPages';
import '../../styles/app.css';

const server = setupServer(...handlers);

const accounts: Array<{ username: string; role: SystemRole; landing: string }> = [
  { username: 'citizen', role: 'CITIZEN', landing: '/citizen/dashboard' },
  { username: 'reception', role: 'RECEPTION_OFFICER', landing: '/reception/dashboard' },
  { username: 'appraisal', role: 'APPRAISAL_OFFICER', landing: '/appraisal/dashboard' },
  { username: 'head', role: 'HEAD_OF_DIVISION', landing: '/division-head/dashboard' },
  { username: 'leader', role: 'COMMUNE_LEADER', landing: '/commune-leader/dashboard' },
  { username: 'records', role: 'RECORDS_CLERK', landing: '/records/dashboard' },
  { username: 'management', role: 'MANAGEMENT_OFFICER', landing: '/management/dashboard' },
  { username: 'admin', role: 'SYSTEM_ADMINISTRATOR', landing: '/administration/dashboard' },
];

function Providers({ children, initialEntry }: { children: ReactNode; initialEntry: string }) {
  return (
    <ConfigProvider>
      <AntdApp>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AuthProvider>{children}</AuthProvider>
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>
  );
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="current-location">{location.pathname}</output>;
}

function renderLogin() {
  return render(
    <Providers initialEntry="/auth/login">
      <Routes>
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </Providers>,
  );
}

function renderRegister() {
  return render(
    <Providers initialEntry="/auth/register">
      <Routes>
        <Route path="/auth/register" element={<RegisterPage />} />
      </Routes>
    </Providers>,
  );
}

function requiredInput(name: 'identifier' | 'password'): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`Không tìm thấy trường ${name} trên biểu mẫu đăng nhập.`);
  return input;
}

function requiredRegisterInput(name: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`Không tìm thấy trường ${name} trên biểu mẫu đăng ký.`);
  return input;
}

function seedAuthenticatedSession(username: string, permissions?: Permission[]) {
  const existing = mockStore.getState().users.find((user) => user.username === username);
  if (!existing) throw new Error(`Không tìm thấy tài khoản demo ${username}.`);

  if (permissions) {
    mockStore.update((draft) => {
      const user = draft.users.find((candidate) => candidate.id === existing.id);
      if (user) user.permissions = permissions;
    });
  }

  const session: AuthSession = {
    token: `route-test-${existing.id}`,
    userId: existing.id,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
  mockStore.setSession(session);
  localStorage.setItem(SESSION_TOKEN_KEY, session.token);
}

function renderProtectedRoute({
  username,
  roles,
  permission,
  permissions,
}: {
  username?: string;
  roles?: SystemRole[];
  permission?: Permission;
  permissions?: Permission[];
}) {
  if (username) seedAuthenticatedSession(username, permissions);
  return render(
    <Providers initialEntry="/protected">
      <Routes>
        <Route
          path="/protected"
          element={
            <ProtectedRoute roles={roles} permission={permission}>
              <h1>Nội dung được phép</h1>
            </ProtectedRoute>
          }
        />
        <Route path="/401" element={<h1>Yêu cầu đăng nhập</h1>} />
        <Route path="/403" element={<h1>Truy cập bị từ chối</h1>} />
      </Routes>
    </Providers>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

beforeEach(() => {
  localStorage.clear();
  mockStore.reset();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());

describe('LoginPage', () => {
  it('đưa người dùng về trang chủ bằng cụm nhận diện có thể dùng bằng bàn phím', async () => {
    const user = userEvent.setup();
    renderLogin();

    const brandLink = screen.getByRole('link', {
      name: 'Về trang chủ – Cổng an sinh xã hội cấp xã',
    });
    expect(brandLink).toHaveAttribute('href', '/');
    expect(brandLink).toHaveClass('public-brand', 'auth-home-brand');
    expect(brandLink.querySelector('.anticon-bank')).toBeInTheDocument();
    expect(brandLink).toHaveTextContent('Cổng an sinh xã hội cấp xã');

    await user.tab();
    expect(brandLink).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByTestId('current-location')).toHaveTextContent('/');
  });

  it('giữ hai trường thông tin đăng nhập cùng kích thước và thẳng hàng', () => {
    renderLogin();

    const identifierRoot = requiredInput('identifier').closest('.ant-input-affix-wrapper');
    const passwordRoot = requiredInput('password').closest('.ant-input-affix-wrapper');
    expect(identifierRoot).toHaveClass('login-credential-input');
    expect(passwordRoot).toHaveClass('login-credential-input');

    const identifierStyle = getComputedStyle(identifierRoot as Element);
    const passwordStyle = getComputedStyle(passwordRoot as Element);
    expect(identifierStyle.width).toBe('100%');
    expect(passwordStyle.width).toBe(identifierStyle.width);
    expect(identifierStyle.height).toBe('40px');
    expect(passwordStyle.height).toBe(identifierStyle.height);
  });

  it('giữ nguyên ghi nhớ, liên kết hỗ trợ và chức năng hiện ẩn mật khẩu', async () => {
    const user = userEvent.setup();
    renderLogin();

    const remember = screen.getByRole('checkbox', { name: 'Ghi nhớ tài khoản' });
    expect(remember).not.toBeChecked();
    await user.click(remember);
    expect(remember).toBeChecked();

    expect(screen.getByRole('link', { name: 'Quên mật khẩu?' })).toHaveAttribute(
      'href',
      '/auth/forgot-password',
    );
    expect(screen.getByRole('link', { name: 'Đăng ký ngay' })).toHaveAttribute(
      'href',
      '/auth/register',
    );

    const passwordInput = requiredInput('password');
    const visibilityToggle = passwordInput
      .closest('.ant-input-password')
      ?.querySelector<HTMLElement>('.ant-input-password-icon');
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(visibilityToggle).toBeInTheDocument();
    await user.click(visibilityToggle as HTMLElement);
    expect(passwordInput).toHaveAttribute('type', 'text');
    await user.click(visibilityToggle as HTMLElement);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it.each(accounts)(
    'đưa $role đến đúng trang tổng quan sau khi đăng nhập',
    async ({ username, landing }) => {
      const user = userEvent.setup();
      renderLogin();

      await user.type(requiredInput('identifier'), username);
      await user.type(requiredInput('password'), 'Demo@123');
      await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

      expect(await screen.findByTestId('current-location')).toHaveTextContent(landing);
      expect(localStorage.getItem(SESSION_TOKEN_KEY)).toMatch(/^demo-session-/);
    },
  );

  it('hiển thị lỗi từ API và giữ người dùng ở trang đăng nhập khi mật khẩu sai', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(requiredInput('identifier'), 'citizen');
    await user.type(requiredInput('password'), 'SaiMatKhau@123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText(MESSAGES['MSG-10'])).toBeInTheDocument();
    expect(screen.queryByTestId('current-location')).not.toBeInTheDocument();
    expect(localStorage.getItem(SESSION_TOKEN_KEY)).toBeNull();
  });

  it('chặn gửi biểu mẫu rỗng và hiển thị lỗi cho cả hai trường bắt buộc', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => {
      const errors = [...document.querySelectorAll('.ant-form-item-explain-error')].map((node) =>
        node.textContent?.trim(),
      );
      expect(errors).toEqual(['Vui lòng nhập tên đăng nhập.', 'Vui lòng nhập mật khẩu.']);
    });
    expect(mockStore.getState().session).toBeNull();
  });
});

describe('ProtectedRoute', () => {
  it('chuyển khách chưa đăng nhập đến 401', async () => {
    renderProtectedRoute({});

    expect(await screen.findByRole('heading', { name: 'Yêu cầu đăng nhập' })).toBeInTheDocument();
  });

  it('chuyển cán bộ thẩm định khỏi route của Trưởng phòng đến 403', async () => {
    renderProtectedRoute({
      username: 'appraisal',
      roles: ['HEAD_OF_DIVISION'],
      permission: 'APPLICATION_REVIEW_AS_HEAD',
    });

    expect(await screen.findByRole('heading', { name: 'Truy cập bị từ chối' })).toBeInTheDocument();
    expect(screen.queryByText('Nội dung được phép')).not.toBeInTheDocument();
  });

  it('từ chối đúng vai trò khi danh sách quyền hiệu lực không chứa quyền route', async () => {
    renderProtectedRoute({
      username: 'head',
      roles: ['HEAD_OF_DIVISION'],
      permission: 'APPLICATION_REVIEW_AS_HEAD',
      permissions: ['PROFILE_VIEW'],
    });

    expect(await screen.findByRole('heading', { name: 'Truy cập bị từ chối' })).toBeInTheDocument();
  });

  it('hiển thị nội dung khi phiên, vai trò và quyền đều hợp lệ', async () => {
    renderProtectedRoute({
      username: 'head',
      roles: ['HEAD_OF_DIVISION'],
      permission: 'APPLICATION_REVIEW_AS_HEAD',
    });

    expect(document.querySelector('.ant-spin')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Nội dung được phép' })).toBeInTheDocument();
  });
});

describe('RegisterPage layout', () => {
  it('giữ các trường thông tin full-width cùng chiều rộng và không phụ thuộc label', () => {
    renderRegister();

    const roots = ['citizenId', 'fullName', 'email', 'phone', 'username'].map((name) =>
      requiredRegisterInput(name).closest('.ant-input-affix-wrapper'),
    );

    roots.forEach((root) => {
      expect(root).toHaveClass('register-input');
      expect(getComputedStyle(root as Element).width).toBe('100%');
      expect(getComputedStyle(root as Element).height).toBe('40px');
      expect(getComputedStyle(root?.closest('.ant-form-item-row') as Element).display).toBe(
        'block',
      );
    });
  });

  it('giữ hai cột mật khẩu bằng nhau và nhóm OTP thẳng theo chiều rộng form', () => {
    const { container } = renderRegister();
    const passwordRow = container.querySelector('.register-password-row');
    const passwordRoot = requiredRegisterInput('password').closest('.ant-input-affix-wrapper');
    const confirmationRoot = requiredRegisterInput('confirmPassword').closest(
      '.ant-input-affix-wrapper',
    );
    const otpGroup = container.querySelector('.register-otp-group');

    expect(getComputedStyle(passwordRow as Element).display).toBe('grid');
    expect(getComputedStyle(passwordRow as Element).gridTemplateColumns).toBe(
      'repeat(2, minmax(0, 1fr))',
    );
    expect(getComputedStyle(passwordRoot as Element).width).toBe('100%');
    expect(getComputedStyle(confirmationRoot as Element).width).toBe('100%');
    expect(getComputedStyle(passwordRoot as Element).height).toBe('40px');
    expect(getComputedStyle(confirmationRoot as Element).height).toBe('40px');
    expect(getComputedStyle(otpGroup as Element).width).toBe('100%');
    expect(otpGroup).toContainElement(requiredRegisterInput('verificationCode'));
    expect(
      within(otpGroup as HTMLElement).getByRole('button', { name: 'Gửi mã OTP' }),
    ).toBeVisible();
  });
});
