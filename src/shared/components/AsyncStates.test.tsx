import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PageEmpty, PageError, PageLoading } from './AsyncStates';

describe('shared asynchronous states', () => {
  it('announces a busy loading region while data is being fetched', () => {
    const { container } = render(<PageLoading rows={2} />);

    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('.ant-skeleton-paragraph li')).toHaveLength(2);
  });

  it('shows an explicit empty result and its recovery action', async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(
      <PageEmpty
        description="Không có hồ sơ phù hợp."
        action={<button onClick={onCreate}>Tạo hồ sơ</button>}
      />,
    );

    expect(screen.getByText('Không có hồ sơ phù hợp.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tạo hồ sơ' }));
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('renders a safe error description and invokes retry exactly once', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(<PageError description="Không thể tải danh sách hồ sơ." onRetry={onRetry} />);

    expect(screen.getByText('Không thể tải danh sách hồ sơ.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
