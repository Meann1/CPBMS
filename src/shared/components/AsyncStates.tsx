import { Alert, Button, Empty, Skeleton, Space, Typography } from 'antd';
import type { ReactNode } from 'react';

export function PageLoading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="surface-card" aria-live="polite" aria-busy="true">
      <Skeleton active paragraph={{ rows }} />
    </div>
  );
}

export function PageError({
  description = 'Không thể tải dữ liệu. Vui lòng thử lại.',
  onRetry,
}: {
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Alert
      type="error"
      showIcon
      title="Đã xảy ra lỗi"
      description={description}
      action={
        onRetry ? (
          <Button size="small" onClick={onRetry}>
            Thử lại
          </Button>
        ) : undefined
      }
    />
  );
}

export function PageEmpty({
  description = 'Không có dữ liệu.',
  action,
}: {
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description}>
      {action}
    </Empty>
  );
}

export function InlineHelp({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Space direction="vertical" size={2}>
      <Typography.Text strong>{title}</Typography.Text>
      <Typography.Text type="secondary">{children}</Typography.Text>
    </Space>
  );
}
