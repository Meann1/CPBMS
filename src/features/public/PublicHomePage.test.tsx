import { App as AntdApp, ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { handlers } from '../../mocks/handlers';
import { mockStore } from '../../mocks/store/mockStore';
import '../../styles/app.css';
import { PublicHomePage } from './PublicHomePage';

const server = setupServer(...handlers);

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="current-location">{location.pathname + location.search}</output>;
}

function renderPublicHome() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <ConfigProvider>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/?source=brand-reload-test']}>
            <Routes>
              <Route
                path="/"
                element={
                  <>
                    <PublicHomePage />
                    <LocationProbe />
                  </>
                }
              />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>,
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

describe('PublicHomePage', () => {
  it('để trình duyệt tải lại tài liệu khi bấm cụm nhận diện trên trang chủ', async () => {
    const user = userEvent.setup();
    const { container } = renderPublicHome();
    const header = container.querySelector('.public-header');
    expect(header).toBeInTheDocument();

    const brandLink = within(header as HTMLElement).getByRole('link', {
      name: 'Về trang chủ – Cổng an sinh xã hội cấp xã',
    });
    expect(brandLink).toHaveAttribute('href', '/');
    expect(brandLink.querySelector('.anticon-bank')).toBeInTheDocument();
    expect(brandLink).toHaveTextContent('Cổng an sinh xã hội cấp xã');

    const preventTestDocumentNavigation = (event: MouseEvent) => event.preventDefault();
    document.addEventListener('click', preventTestDocumentNavigation);
    try {
      await user.click(brandLink);
    } finally {
      document.removeEventListener('click', preventTestDocumentNavigation);
    }

    await waitFor(() =>
      expect(screen.getByTestId('current-location')).toHaveTextContent(
        '/?source=brand-reload-test',
      ),
    );
    expect(
      screen.getByRole('heading', { name: 'Chính sách đến đúng người, đúng lúc' }),
    ).toBeInTheDocument();
  });
});
