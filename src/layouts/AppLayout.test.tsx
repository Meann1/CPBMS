import { App as AntdApp, Button, ConfigProvider } from 'antd';
import { cleanup, render, screen, within } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../features/auth/AuthContext';
import { demoUsers } from '../mocks/data/seed';
import { handlers } from '../mocks/handlers';
import { mockStore } from '../mocks/store/mockStore';
import { SESSION_TOKEN_KEY } from '../services/api/client';
import { PageTitle } from '../shared/components/PageElements';
import type { AuthSession, SystemRole } from '../shared/types/domain';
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

const server = setupServer(...handlers);

const accounts: Array<{ username: string; role: SystemRole; landing: string }> = [
  { username: 'citizen', role: 'CITIZEN', landing: '/citizen/dashboard' },
  { username: 'reception', role: 'RECEPTION_OFFICER', landing: '/reception/dashboard' },
  { username: 'appraisal', role: 'APPRAISAL_OFFICER', landing: '/appraisal/dashboard' },
  { username: 'head', role: 'HEAD_OF_DIVISION', landing: '/division-head/dashboard' },
  { username: 'leader', role: 'COMMUNE_LEADER', landing: '/commune-leader/dashboard' },
  { username: 'management', role: 'MANAGEMENT_OFFICER', landing: '/management/dashboard' },
  { username: 'admin', role: 'SYSTEM_ADMINISTRATOR', landing: '/administration/dashboard' },
];

const rolesWithNotifications: SystemRole[] = [
  'CITIZEN',
  'RECEPTION_OFFICER',
  'APPRAISAL_OFFICER',
  'HEAD_OF_DIVISION',
  'COMMUNE_LEADER',
  'MANAGEMENT_OFFICER',
];

function seedSession(username: string) {
  const user = demoUsers.find((candidate) => candidate.username === username);
  if (!user) throw new Error(`Không tìm thấy tài khoản demo ${username}.`);

  const session: AuthSession = {
    token: `layout-test-${user.id}`,
    userId: user.id,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
  mockStore.setSession(session);
  localStorage.setItem(SESSION_TOKEN_KEY, session.token);
  return user;
}

function renderLanding(username: string, landing: string) {
  const user = seedSession(username);
  const result = render(
    <ConfigProvider>
      <AntdApp>
        <MemoryRouter initialEntries={[landing]}>
          <AuthProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route
                  path={landing}
                  element={
                    <PageTitle
                      title={`Trang tổng quan ${user.role}`}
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
  return { ...result, user };
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

beforeEach(() => {
  localStorage.clear();
  mockStore.reset();
  breakpointState.current = { lg: true };
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());

describe('AppLayout shared authenticated header', () => {
  it.each(accounts)(
    'giữ header và nội dung landing của $role trong cùng layout dùng chung',
    async ({ username, role, landing }) => {
      const { container, user } = renderLanding(username, landing);
      const header = await screen.findByRole('banner');
      const headerScope = within(header);
      const content = container.querySelector('.app-content');

      expect(header).toHaveClass('app-header');
      expect(headerScope.getByRole('button', { name: 'Thu gọn thanh điều hướng' })).toBeVisible();
      expect(headerScope.getByRole('button', { name: 'Mở menu tài khoản' })).toBeVisible();
      expect(headerScope.getByText(user.fullName)).toBeVisible();
      expect(header.querySelector('.app-header-user-title')).toHaveTextContent(user.title);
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
    const { container } = renderLanding('management', '/management/dashboard');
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
