import {
  BellOutlined,
  BankOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Drawer, Dropdown, Grid, Layout, Menu, Space, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { flattenNavigation, getNavigation, type NavigationItem } from '../app/config/navigation';
import { useAuth } from '../features/auth/AuthContext';
import { DemoTools } from '../features/system/DemoTools';

const { Header, Sider, Content } = Layout;

const ROLE_LABELS: Record<string, string> = {
  CITIZEN: 'Công dân',
  RECEPTION_OFFICER: 'Cán bộ tiếp nhận',
  APPRAISAL_OFFICER: 'Cán bộ thẩm định',
  HEAD_OF_DIVISION: 'Trưởng phòng',
  COMMUNE_LEADER: 'Lãnh đạo xã',
  RECORDS_CLERK: 'Văn thư – lưu trữ',
  MANAGEMENT_OFFICER: 'Cán bộ quản lý',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
};

const NOTIFICATION_ROUTES: Partial<Record<string, string>> = {
  CITIZEN: '/citizen/notifications',
  RECEPTION_OFFICER: '/reception/notifications',
  APPRAISAL_OFFICER: '/appraisal/notifications',
  HEAD_OF_DIVISION: '/division-head/notifications',
  COMMUNE_LEADER: '/commune-leader/notifications',
  MANAGEMENT_OFFICER: '/management/notifications',
};

function toMenuItems(items: NavigationItem[]): MenuProps['items'] {
  return items.map((item) => ({
    key: item.key,
    label: item.label,
    icon: item.icon,
    children: item.children ? toMenuItems(item.children) : undefined,
  }));
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand-block">
      <div className="brand-mark">
        <BankOutlined />
      </div>
      {!compact && (
        <div>
          <div className="brand-title">Quản lý an sinh xã hội</div>
          <div className="brand-subtitle">Cổng nghiệp vụ cấp xã</div>
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const desktop = Boolean(screens.lg);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigation = useMemo(() => (user ? getNavigation(user) : []), [user]);
  const flat = useMemo(() => flattenNavigation(navigation), [navigation]);
  const selected =
    flat
      .filter((item) => item.key.startsWith('/') && location.pathname.startsWith(item.key))
      .sort((a, b) => b.key.length - a.key.length)[0]?.key ?? location.pathname;
  const pageLabel = flat.find((item) => item.key === selected)?.label ?? 'Cổng nghiệp vụ';
  const notificationRoute = NOTIFICATION_ROUTES[user?.role ?? ''];

  if (!user) return null;

  const menu = (
    <Menu
      className="app-menu"
      theme="dark"
      mode="inline"
      selectedKeys={[selected]}
      defaultOpenKeys={navigation.filter((item) => item.children).map((item) => item.key)}
      items={toMenuItems(navigation)}
      onClick={({ key }) => {
        if (String(key).startsWith('/')) {
          navigate(String(key));
          setDrawerOpen(false);
        }
      }}
    />
  );

  const userMenu: MenuProps = {
    items: [
      { key: 'profile', label: 'Hồ sơ cá nhân', icon: <UserOutlined /> },
      { key: 'password', label: 'Đổi mật khẩu', icon: <SafetyCertificateOutlined /> },
      { type: 'divider' },
      { key: 'logout', label: 'Đăng xuất', icon: <LogoutOutlined />, danger: true },
    ],
    onClick: ({ key }) => {
      if (key === 'profile') navigate('/account/profile');
      if (key === 'password') navigate('/account/change-password');
      if (key === 'logout') void logout().then(() => navigate('/auth/login'));
    },
  };

  return (
    <Layout className="app-shell">
      {desktop ? (
        <Sider
          className="app-sider"
          width={252}
          collapsedWidth={76}
          collapsed={collapsed}
          trigger={null}
        >
          <Brand compact={collapsed} />
          {menu}
        </Sider>
      ) : (
        <Drawer
          placement="left"
          width={286}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          styles={{ body: { padding: 0, background: '#06244b' }, header: { display: 'none' } }}
        >
          <Brand />
          {menu}
        </Drawer>
      )}
      <Layout className="app-main-layout">
        <Header className="app-header">
          <Space className="app-header-context" size={12}>
            <Button
              className="app-header-menu-toggle"
              type="text"
              aria-label={desktop ? 'Thu gọn thanh điều hướng' : 'Mở thanh điều hướng'}
              icon={
                desktop ? (
                  collapsed ? (
                    <MenuUnfoldOutlined />
                  ) : (
                    <MenuFoldOutlined />
                  )
                ) : (
                  <MenuOutlined />
                )
              }
              onClick={() => (desktop ? setCollapsed((value) => !value) : setDrawerOpen(true))}
            />
            <div className="app-header-page">
              <Typography.Text className="app-header-page-label" strong>
                {pageLabel}
              </Typography.Text>
              {desktop && <div className="app-header-role">{ROLE_LABELS[user.role]}</div>}
            </div>
          </Space>
          <Space className="app-header-actions" size={16}>
            {notificationRoute && (
              <Button
                className="app-header-notification"
                type="text"
                icon={<BellOutlined />}
                aria-label="Thông báo"
                onClick={() => navigate(notificationRoute)}
              />
            )}
            <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <Button className="app-header-account" type="text" aria-label="Mở menu tài khoản">
                <Space className="app-header-account-content">
                  <Avatar style={{ background: '#0d477f' }}>{user.fullName.slice(0, 1)}</Avatar>
                  {desktop && (
                    <div className="app-header-identity">
                      <div className="app-header-user-name">{user.fullName}</div>
                      <div className="app-header-user-title">{user.title}</div>
                    </div>
                  )}
                </Space>
              </Button>
            </Dropdown>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>
      <DemoTools />
    </Layout>
  );
}
