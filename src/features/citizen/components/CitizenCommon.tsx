import {
  BellOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, Empty, Result, Skeleton, Space, Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CitizenApplication, Policy } from '../types';
import {
  applicationStatusColors,
  applicationStatusLabels,
  formatDate,
  getCitizenApiError,
} from '../utils';

export function CitizenLoading({ rows = 4 }: { rows?: number }) {
  return (
    <Card className="surface-card" aria-busy="true" aria-live="polite">
      <Skeleton active paragraph={{ rows }} />
    </Card>
  );
}

export function CitizenError({
  error,
  onRetry,
  title = 'Không thể tải dữ liệu',
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <Alert
      showIcon
      type="error"
      title={title}
      description={getCitizenApiError(error)}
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

export function CitizenEmpty({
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

export function CitizenStatusTag({ status }: { status: string }) {
  return (
    <Tag color={applicationStatusColors[status] ?? 'blue'}>
      {applicationStatusLabels[status] ?? status}
    </Tag>
  );
}

export function PolicySummaryCard({ policy }: { policy: Policy }) {
  return (
    <Card
      className="surface-card"
      actions={[
        <Link key="detail" to={`/citizen/policies/${policy.id}`}>
          Xem chi tiết
        </Link>,
        <Link key="eligibility" to={`/citizen/eligibility?policyId=${policy.id}`}>
          Kiểm tra điều kiện
        </Link>,
        <Link key="apply" to={`/citizen/applications/new?policyId=${policy.id}`}>
          Nộp hồ sơ
        </Link>,
      ]}
    >
      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        <Space wrap>
          <Tag color="blue">{policy.category}</Tag>
          <Typography.Text type="secondary">{policy.code}</Typography.Text>
        </Space>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {policy.title}
        </Typography.Title>
        <Typography.Paragraph type="secondary" ellipsis={{ rows: 3 }}>
          {policy.summary || policy.description || 'Xem thông tin chi tiết của chính sách.'}
        </Typography.Paragraph>
        <Space size="large" wrap>
          <Space size={6}>
            <CheckCircleOutlined /> {policy.targetGroup}
          </Space>
          {policy.applicationDeadline && (
            <Space size={6}>
              <ClockCircleOutlined /> Hạn: {formatDate(policy.applicationDeadline)}
            </Space>
          )}
        </Space>
      </Space>
    </Card>
  );
}

export function ApplicationSummaryCard({ application }: { application: CitizenApplication }) {
  return (
    <Card
      size="small"
      actions={[
        <Link key="view" to={`/citizen/applications/${application.id}`}>
          Xem hồ sơ
        </Link>,
      ]}
    >
      <Space direction="vertical" size={6} style={{ width: '100%' }}>
        <Space wrap>
          <FileTextOutlined />
          <Typography.Text strong>{application.code}</Typography.Text>
          <CitizenStatusTag status={application.status} />
        </Space>
        <Typography.Text>{application.policyTitle}</Typography.Text>
        <Typography.Text type="secondary">
          Cập nhật:{' '}
          {formatDate(application.updatedAt ?? application.submittedAt ?? application.createdAt)}
        </Typography.Text>
      </Space>
    </Card>
  );
}

export function CitizenSuccessResult({
  title,
  subTitle,
  trackingCode,
  trackingLabel = 'Mã theo dõi',
  onReset,
}: {
  title: string;
  subTitle?: string;
  trackingCode?: string;
  trackingLabel?: string;
  onReset?: () => void;
}) {
  return (
    <Result
      status="success"
      title={title}
      subTitle={
        <Space direction="vertical">
          {subTitle && <span>{subTitle}</span>}
          {trackingCode && (
            <Typography.Text copyable strong>
              {trackingLabel}: {trackingCode}
            </Typography.Text>
          )}
        </Space>
      }
      extra={
        <Space wrap>
          {onReset && (
            <Button type="primary" onClick={onReset}>
              Gửi yêu cầu khác
            </Button>
          )}
          <Button icon={<BellOutlined />}>
            <Link to="/citizen/notifications">Xem thông báo</Link>
          </Button>
        </Space>
      }
    />
  );
}
