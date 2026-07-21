import { App as AntdApp, ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../../features/auth/AuthContext';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: { retry: 0 },
        },
      }),
  );

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#0b4f86',
          colorInfo: '#1f6fb2',
          colorSuccess: '#2e7d5b',
          colorWarning: '#d89614',
          colorError: '#c83f49',
          colorText: '#17233c',
          colorTextSecondary: '#66758c',
          colorBgLayout: '#f3f7fb',
          borderRadius: 10,
          borderRadiusLG: 12,
          controlHeight: 38,
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        },
        components: {
          Button: { fontWeight: 650 },
          Card: { headerFontSize: 16 },
          Menu: {
            darkItemBg: '#06244b',
            darkSubMenuItemBg: '#041b39',
            darkItemSelectedBg: '#165f96',
          },
          Table: { headerBg: '#eef4fa', headerColor: '#17365d', rowHoverBg: '#f5f9fd' },
        },
      }}
    >
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider onSessionCleared={() => queryClient.clear()}>{children}</AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>
  );
}
