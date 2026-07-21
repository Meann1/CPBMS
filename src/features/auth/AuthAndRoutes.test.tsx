import { App as AntdApp, ConfigProvider } from 'antd';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { ProtectedRoute } from '../../app/router/RouteGuards';
import { clearMockAuthPrincipal, getMockAuthPrincipal } from '../../mocks/authBridge';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import type { SystemRole } from '../../shared/types/domain';
import { AuthProvider, useAuth } from './AuthContext';
import { LoginPage, RegisterPage } from './AuthPages';
import type { ApiResponse, BackendAuthUserDto } from './types';
import '../../styles/app.css';

const backendRoleNames: Record<SystemRole, string> = {
  CITIZEN: 'Citizen',
  RECEPTION_OFFICER: 'Reception',
  APPRAISAL_OFFICER: 'Appraisal',
  HEAD_OF_DIVISION: 'Head',
  COMMUNE_LEADER: 'Leader',
  RECORDS_CLERK: 'Records',
  MANAGEMENT_OFFICER: 'Management',
  SYSTEM_ADMINISTRATOR: 'Admin',
};

const accounts: Array<{ credential: string; role: SystemRole; landing: string }> = [
  { credential: 'citizen@example.test', role: 'CITIZEN', landing: '/citizen/dashboard' },
  {
    credential: 'reception@example.test',
    role: 'RECEPTION_OFFICER',
    landing: '/reception/dashboard',
  },
  {
    credential: 'appraisal@example.test',
    role: 'APPRAISAL_OFFICER',
    landing: '/appraisal/dashboard',
  },
  {
    credential: 'head@example.test',
    role: 'HEAD_OF_DIVISION',
    landing: '/division-head/dashboard',
  },
  {
    credential: 'leader@example.test',
    role: 'COMMUNE_LEADER',
    landing: '/commune-leader/dashboard',
  },
  { credential: 'records@example.test', role: 'RECORDS_CLERK', landing: '/records/dashboard' },
  {
    credential: 'management@example.test',
    role: 'MANAGEMENT_OFFICER',
    landing: '/management/dashboard',
  },
  {
    credential: 'admin@example.test',
    role: 'SYSTEM_ADMINISTRATOR',
    landing: '/administration/dashboard',
  },
];

const unauthorized = () =>
  HttpResponse.json({ code: 401, message: 'Authentication required.' }, { status: 401 });

const authResponse = (
  role: SystemRole,
  suffix: string = role,
): ApiResponse<BackendAuthUserDto> => ({
  code: 200,
  message: 'Success',
  data: {
    userId: `backend-user-${suffix}`,
    email: `${suffix.toLocaleLowerCase()}@example.test`,
    name: `Người dùng ${suffix}`,
    role: backendRoleNames[role],
  },
});

const server = setupServer(
  http.get(`${BACKEND_API_BASE_URL}/auth/me`, unauthorized),
  http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, unauthorized),
  http.post(`${BACKEND_API_BASE_URL}/auth/logout`, () =>
    HttpResponse.json({ code: 200, message: 'Logged out successfully' }),
  ),
);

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

function AuthProbe() {
  const { status, user, logout, restoreSession } = useAuth();
  return (
    <div>
      <output data-testid="auth-status">{status}</output>
      <output data-testid="auth-user">{user?.email ?? 'none'}</output>
      <button type="button" onClick={() => void logout()}>
        Đăng xuất thử nghiệm
      </button>
      <button type="button" onClick={() => void restoreSession()}>
        Khôi phục thử nghiệm
      </button>
    </div>
  );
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
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </Providers>,
  );
}

function requiredInput(name: 'credential' | 'password'): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`Không tìm thấy trường ${name} trên biểu mẫu đăng nhập.`);
  return input;
}

function requiredRegisterInput(name: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) throw new Error(`Không tìm thấy trường ${name} trên biểu mẫu đăng ký.`);
  return input;
}

function renderProtectedRoute({
  role,
  allowedRole,
}: {
  role?: SystemRole;
  allowedRole?: SystemRole;
}) {
  if (role) {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/auth/me`, () => HttpResponse.json(authResponse(role))),
    );
  }
  return render(
    <Providers initialEntry="/protected">
      <Routes>
        <Route
          path="/protected"
          element={
            <ProtectedRoute roles={allowedRole ? [allowedRole] : undefined}>
              <h1>Nội dung được phép</h1>
            </ProtectedRoute>
          }
        />
        <Route path="/auth/login" element={<h1>Đăng nhập để tiếp tục</h1>} />
        <Route path="/403" element={<h1>Truy cập bị từ chối</h1>} />
      </Routes>
    </Providers>,
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearMockAuthPrincipal();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());

describe('LoginPage với Backend Auth', () => {
  it('khóa đăng nhập cho đến khi restore session kết thúc', async () => {
    let finishRestore!: () => void;
    const pendingRestore = new Promise<void>((resolve) => {
      finishRestore = resolve;
    });
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/auth/me`, async () => {
        await pendingRestore;
        return unauthorized();
      }),
    );

    renderLogin();

    const loginButton = screen.getByRole('button', { name: 'Đăng nhập' });
    expect(loginButton).toBeDisabled();
    finishRestore();
    await waitFor(() => expect(loginButton).toBeEnabled());
  });

  it('đưa người dùng về trang chủ bằng cụm nhận diện có thể dùng bằng bàn phím', async () => {
    const user = userEvent.setup();
    renderLogin();

    const brandLink = screen.getByRole('link', {
      name: 'Về trang chủ – Cổng an sinh xã hội cấp xã',
    });
    expect(brandLink).toHaveAttribute('href', '/');
    expect(brandLink.querySelector('.anticon-left')).toBeInTheDocument();
    expect(brandLink.querySelector('.anticon-bank')).toBeInTheDocument();
    await user.tab();
    expect(brandLink).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(await screen.findByTestId('current-location')).toHaveTextContent('/');
  });

  it('giữ hai trường thông tin đăng nhập cùng kích thước và thẳng hàng', () => {
    renderLogin();

    const credentialRoot = requiredInput('credential').closest('.ant-input-affix-wrapper');
    const passwordRoot = requiredInput('password').closest('.ant-input-affix-wrapper');
    expect(credentialRoot).toHaveClass('login-credential-input');
    expect(passwordRoot).toHaveClass('login-credential-input');
    expect(getComputedStyle(credentialRoot as Element).width).toBe('100%');
    expect(getComputedStyle(passwordRoot as Element).width).toBe('100%');
  });

  it('giữ nguyên ghi nhớ, liên kết hỗ trợ và chức năng hiện ẩn mật khẩu', async () => {
    const user = userEvent.setup();
    renderLogin();

    const remember = screen.getByRole('checkbox', { name: 'Ghi nhớ tài khoản' });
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
    await user.click(visibilityToggle as HTMLElement);
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it.each(accounts)(
    'đưa $role đến đúng trang tổng quan mà không lưu token',
    async ({ credential, role, landing }) => {
      let authorizationHeader: string | null = null;
      server.use(
        http.post(`${BACKEND_API_BASE_URL}/auth/login`, async ({ request }) => {
          const body = (await request.json()) as { credential: string; password: string };
          expect(body).toEqual({ credential, password: 'safe-test-password' });
          authorizationHeader = request.headers.get('authorization');
          return HttpResponse.json(authResponse(role));
        }),
      );
      const user = userEvent.setup();
      renderLogin();

      await user.type(requiredInput('credential'), credential);
      await user.type(requiredInput('password'), 'safe-test-password');
      await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

      expect(await screen.findByTestId('current-location')).toHaveTextContent(landing);
      expect(authorizationHeader).toBeNull();
      expect(localStorage.getItem('commune-policy-beneficiary.session-token')).toBeNull();
      expect(sessionStorage.length).toBe(0);
      expect(getMockAuthPrincipal()).toMatchObject({
        authenticated: true,
        userId: `backend-user-${role}`,
        role,
      });
    },
  );

  it.each([
    [400, 'Dữ liệu đăng nhập không hợp lệ. Vui lòng kiểm tra lại.'],
    [401, 'Tài khoản hoặc mật khẩu không chính xác.'],
    [403, 'Tài khoản không hoạt động hoặc đã bị cấm.'],
    [423, 'Tài khoản đang tạm khóa. Vui lòng thử lại sau.'],
    [429, 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.'],
  ] as const)('hiển thị lỗi tiếng Việt an toàn khi Backend trả %s', async (status, expected) => {
    const sensitiveBackendMessage = 'Sensitive Backend authentication diagnostic';
    const submittedPassword = 'invalid-test-value';
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/login`, () =>
        HttpResponse.json({ code: status, message: sensitiveBackendMessage }, { status }),
      ),
    );
    const user = userEvent.setup();
    renderLogin();

    await user.type(requiredInput('credential'), 'unknown@example.test');
    await user.type(requiredInput('password'), submittedPassword);
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(sensitiveBackendMessage);
    expect(document.body).not.toHaveTextContent(submittedPassword);
    expect(getMockAuthPrincipal()).toBeNull();
  });

  it('từ chối role không xác định, thu hồi session và không cấp quyền', async () => {
    let logoutCalls = 0;
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/login`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Login successful',
          data: {
            userId: 'backend-user-unknown-role',
            email: 'unknown-role@example.test',
            name: 'Unknown role',
            role: 'UNSUPPORTED_BACKEND_ROLE',
          },
        }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/auth/logout`, () => {
        logoutCalls += 1;
        return HttpResponse.json({ code: 200, message: 'Logged out successfully' });
      }),
    );
    const user = userEvent.setup();
    renderLogin();

    await user.type(requiredInput('credential'), 'unknown-role@example.test');
    await user.type(requiredInput('password'), 'invalid-test-value');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(
      await screen.findByText('Vai trò tài khoản chưa được hỗ trợ trên hệ thống Front-end.'),
    ).toBeInTheDocument();
    expect(logoutCalls).toBe(1);
    expect(getMockAuthPrincipal()).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Đăng nhập$/ })).toBeEnabled();
    });
  });

  it('chặn gửi biểu mẫu rỗng và hiển thị lỗi cho cả hai trường bắt buộc', async () => {
    const user = userEvent.setup();
    renderLogin();
    const loginButton = screen.getByRole('button', { name: 'Đăng nhập' });
    await waitFor(() => expect(loginButton).toBeEnabled());
    await user.click(loginButton);

    await waitFor(() => {
      const errors = [...document.querySelectorAll('.ant-form-item-explain-error')].map((node) =>
        node.textContent?.trim(),
      );
      expect(errors).toEqual([
        'Vui lòng nhập email hoặc số điện thoại.',
        'Vui lòng nhập mật khẩu.',
      ]);
    });
  });
});

describe('Auth restore, logout và ProtectedRoute', () => {
  it.each(['/', '/auth/register', '/auth/forgot-password'])(
    'không ép route public %s sang login khi không có session',
    async (initialEntry) => {
      render(
        <Providers initialEntry={initialEntry}>
          <AuthProbe />
          <LocationProbe />
        </Providers>,
      );

      await waitFor(() =>
        expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated'),
      );
      expect(screen.getByTestId('current-location')).toHaveTextContent(initialEntry);
    },
  );

  it('khôi phục session bằng /auth/me và xóa bridge sau logout', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/auth/me`, () =>
        HttpResponse.json(authResponse('CITIZEN', 'restore')),
      ),
    );
    const user = userEvent.setup();
    render(
      <Providers initialEntry="/probe">
        <AuthProbe />
      </Providers>,
    );

    expect(await screen.findByTestId('auth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('restore@example.test');
    expect(getMockAuthPrincipal()).toMatchObject({ role: 'CITIZEN' });

    await user.click(screen.getByRole('button', { name: 'Đăng xuất thử nghiệm' }));
    await waitFor(() =>
      expect(screen.getByTestId('auth-status')).toHaveTextContent('unauthenticated'),
    );
    expect(getMockAuthPrincipal()).toBeNull();
  });

  it('giữ session và bridge khi /auth/me trả 403', async () => {
    let meCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/auth/me`, () => {
        meCalls += 1;
        return meCalls === 1
          ? HttpResponse.json(authResponse('APPRAISAL_OFFICER', 'forbidden'))
          : HttpResponse.json({ code: 403, message: 'Forbidden' }, { status: 403 });
      }),
    );
    const user = userEvent.setup();
    render(
      <Providers initialEntry="/probe">
        <AuthProbe />
        <LocationProbe />
      </Providers>,
    );

    expect(await screen.findByTestId('auth-status')).toHaveTextContent('authenticated');
    await user.click(screen.getByRole('button', { name: 'Khôi phục thử nghiệm' }));

    await waitFor(() => expect(screen.getByTestId('current-location')).toHaveTextContent('/403'));
    expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('forbidden@example.test');
    expect(getMockAuthPrincipal()).toMatchObject({ role: 'APPRAISAL_OFFICER' });
  });

  it('chuyển khách chưa đăng nhập thẳng đến login', async () => {
    renderProtectedRoute({});
    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập để tiếp tục' }),
    ).toBeInTheDocument();
  });

  it('chuyển sai role đến 403 nhưng giữ session và bridge', async () => {
    renderProtectedRoute({ role: 'APPRAISAL_OFFICER', allowedRole: 'HEAD_OF_DIVISION' });

    expect(await screen.findByRole('heading', { name: 'Truy cập bị từ chối' })).toBeInTheDocument();
    expect(getMockAuthPrincipal()).toMatchObject({ role: 'APPRAISAL_OFFICER' });
  });

  it('cho đúng role truy cập dù DTO Backend không có permissions hoặc rights', async () => {
    renderProtectedRoute({ role: 'HEAD_OF_DIVISION', allowedRole: 'HEAD_OF_DIVISION' });
    expect(await screen.findByRole('heading', { name: 'Nội dung được phép' })).toBeInTheDocument();
  });
});

describe('RegisterPage layout vẫn thuộc Mock API', () => {
  it('đưa người dùng về trang chủ bằng cụm nhận diện có mũi tên quay lại', async () => {
    const user = userEvent.setup();
    renderRegister();

    const brandLink = screen.getByRole('link', {
      name: 'Về trang chủ – Cổng an sinh xã hội cấp xã',
    });
    expect(brandLink).toHaveAttribute('href', '/');
    expect(brandLink.querySelector('.anticon-left')).toBeInTheDocument();
    expect(brandLink.querySelector('.anticon-bank')).toBeInTheDocument();

    await user.click(brandLink);

    expect(await screen.findByTestId('current-location')).toHaveTextContent('/');
  });

  it('giữ các trường thông tin full-width cùng chiều rộng và không phụ thuộc label', () => {
    renderRegister();

    const roots = ['citizenId', 'fullName', 'email', 'phone', 'username'].map((name) =>
      requiredRegisterInput(name).closest('.ant-input-affix-wrapper'),
    );
    roots.forEach((root) => {
      expect(root).toHaveClass('register-input');
      expect(getComputedStyle(root as Element).width).toBe('100%');
    });
  });

  it('giữ hai cột mật khẩu bằng nhau và nhóm OTP thẳng theo chiều rộng form', () => {
    const { container } = renderRegister();
    const passwordRow = container.querySelector('.register-password-row');
    const otpGroup = container.querySelector('.register-otp-group');

    expect(getComputedStyle(passwordRow as Element).display).toBe('grid');
    expect(otpGroup).toContainElement(requiredRegisterInput('verificationCode'));
    expect(
      within(otpGroup as HTMLElement).getByRole('button', { name: 'Gửi mã OTP' }),
    ).toBeVisible();
  });
});
