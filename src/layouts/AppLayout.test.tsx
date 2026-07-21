import { App as AntdApp, Button, ConfigProvider } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../features/auth/AuthContext';
import { roleLabels, roleLandingRoutes } from '../features/auth/roles';
import { clearMockAuthPrincipal } from '../mocks/authBridge';
import { BACKEND_API_BASE_URL } from '../services/api/backendClient';
import { PageTitle } from '../shared/components/PageElements';
import type { SystemRole } from '../shared/types/domain';
import '../styles/app.css';
import { AppLayout } from './AppLayout';

const { breakpointState } = vi.hoisted(() => ({
  breakpointState: { current: { lg: true } },
}));

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  return {
    ...actual,
    Grid: {
      ...actual.Grid,
      useBreakpoint: () => breakpointState.current,
    },
  };
});

const server = setupServer();

interface LayoutAccount {
  backendRole: string;
  role: SystemRole;
  landing: string;
  name: string;
  email: string;
}

const accounts: LayoutAccount[] = [
  {
    backendRole: 'Citizen',
    role: 'CITIZEN',
    landing: roleLandingRoutes.CITIZEN,
    name: 'Nguyễn An',
    email: 'citizen@example.test',
  },
  {
    backendRole: 'Reception',
    role: 'RECEPTION_OFFICER',
    landing: roleLandingRoutes.RECEPTION_OFFICER,
    name: 'Trần Bình',
    email: 'reception@example.test',
  },
  {
    backendRole: 'Appraisal',
    role: 'APPRAISAL_OFFICER',
    landing: roleLandingRoutes.APPRAISAL_OFFICER,
    name: 'Lê Minh',
    email: 'appraisal@example.test',
  },
  {
    backendRole: 'Head',
    role: 'HEAD_OF_DIVISION',
    landing: roleLandingRoutes.HEAD_OF_DIVISION,
    name: 'Phạm Hà',
    email: 'head@example.test',
  },
  {
    backendRole: 'Leader',
    role: 'COMMUNE_LEADER',
    landing: roleLandingRoutes.COMMUNE_LEADER,
    name: 'Đỗ Lan',
    email: 'leader@example.test',
  },
  {
    backendRole: 'Management',
    role: 'MANAGEMENT_OFFICER',
    landing: roleLandingRoutes.MANAGEMENT_OFFICER,
    name: 'Bùi Quản lý',
    email: 'management@example.test',
  },
  {
    backendRole: 'Admin',
    role: 'SYSTEM_ADMINISTRATOR',
    landing: roleLandingRoutes.SYSTEM_ADMINISTRATOR,
    name: 'Vũ Quản trị',
    email: 'admin@example.test',
  },
];

const rolesWithNotifications: SystemRole[] = [
  'CITIZEN',
  'RECEPTION_OFFICER',
  'APPRAISAL_OFFICER',
  'HEAD_OF_DIVISION',
  'COMMUNE_LEADER',
  'MANAGEMENT_OFFICER',
];

function renderLanding(account: LayoutAccount) {
  server.use(
    http.get(`${BACKEND_API_BASE_URL}/auth/me`, () =>
      HttpResponse.json({
        code: 200,
        message: 'OK',
        data: {
          userId: `layout-${account.role.toLocaleLowerCase()}`,
          email: account.email,
          name: account.name,
          role: account.backendRole,
        },
      }),
    ),
  );

  const result = render(
    <ConfigProvider>
      <AntdApp>
        <MemoryRouter initialEntries={[account.landing]}>
          <AuthProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route
                  path={account.landing}
                  element={
                    <PageTitle
                      title={`Trang tổng quan ${account.role}`}
                      extra={<Button type="primary">Thao tác nghiệp vụ</Button>}
                    />
                  }
                />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </AntdApp>
    </ConfigProvider>,
  );
  return result;
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearMockAuthPrincipal();
  breakpointState.current = { lg: true };
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  clearMockAuthPrincipal();
});

afterAll(() => server.close());

describe('AppLayout shared authenticated header', () => {
  it.each(accounts)(
    'giữ header và nội dung landing của $role trong cùng layout dùng chung',
    async (account) => {
      const { role, name } = account;
      const { container } = renderLanding(account);
      const header = await screen.findByRole('banner');
      const headerScope = within(header);
      const content = container.querySelector('.app-content');

      expect(header).toHaveClass('app-header');
      expect(headerScope.getByRole('button', { name: 'Thu gọn thanh điều hướng' })).toBeVisible();
      expect(headerScope.getByRole('button', { name: 'Mở menu tài khoản' })).toBeVisible();
      expect(headerScope.getByText(name)).toBeVisible();
      expect(header.querySelector('.app-header-user-title')).toHaveTextContent(roleLabels[role]);
      expect(header.querySelector('.app-header-role')).toHaveTextContent(roleLabels[role]);
      if (rolesWithNotifications.includes(role)) {
        expect(headerScope.getByRole('button', { name: 'Thông báo' })).toBeVisible();
      } else {
        expect(headerScope.queryByRole('button', { name: 'Thông báo' })).not.toBeInTheDocument();
      }

      expect(screen.getByRole('heading', { name: `Trang tổng quan ${role}` })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Thao tác nghiệp vụ' })).toBeVisible();
      expect(header.nextElementSibling).toBe(content);

      const headerStyle = getComputedStyle(header);
      expect(headerStyle.position).toBe('sticky');
      expect(headerStyle.top).toBe('0px');
      expect(headerStyle.height).toBe('64px');
      expect(headerStyle.minHeight).toBe('64px');
      expect(headerStyle.lineHeight).toBe('normal');
      expect(getComputedStyle(header.querySelector('.app-header-page') as Element).lineHeight).toBe(
        '1.25',
      );
      expect(
        getComputedStyle(header.querySelector('.app-header-identity') as Element).lineHeight,
      ).toBe('1.2');
    },
  );

  it.each([
    { label: 'tablet', width: 768 },
    { label: 'mobile', width: 375 },
  ])('giữ các điều khiển chính trong header responsive ở $label', async ({ width }) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    breakpointState.current = { lg: false };
    const managementAccount = accounts.find((account) => account.role === 'MANAGEMENT_OFFICER');
    if (!managementAccount) throw new Error('Missing Management layout test account.');
    const { container } = renderLanding(managementAccount);
    const header = await screen.findByRole('banner');
    const headerScope = within(header);

    expect(headerScope.getByRole('button', { name: 'Mở thanh điều hướng' })).toBeVisible();
    expect(headerScope.getByRole('button', { name: 'Thông báo' })).toBeVisible();
    expect(headerScope.getByRole('button', { name: 'Mở menu tài khoản' })).toBeVisible();
    expect(header.querySelector('.ant-avatar')).toHaveTextContent('B');
    expect(header.querySelector('.app-header-context')).toBeInTheDocument();
    expect(header.querySelector('.app-header-actions')).toBeInTheDocument();
    expect(container.querySelector('.app-content')).toBeInTheDocument();
    expect(container.querySelector('.app-sider')).not.toBeInTheDocument();
  });
});
