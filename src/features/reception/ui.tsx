import { ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ApplicationRecord, DashboardMetric } from './model';

const STATUS: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Bản nháp', color: 'default' },
  SUBMITTED: { label: 'Đã nộp', color: 'blue' },
  SUPPLEMENT_REQUIRED: { label: 'Chờ bổ sung', color: 'gold' },
  UNDER_REVIEW: { label: 'Đang thẩm định', color: 'processing' },
  APPROVED: { label: 'Đã phê duyệt', color: 'green' },
  DECISION_ISSUED: { label: 'Đã ban hành quyết định', color: 'success' },
  ARCHIVED: { label: 'Đã lưu trữ', color: 'default' },
  PENDING_INTAKE_REVIEW: { label: 'Chờ tiếp nhận', color: 'cyan' },
  INTAKE_DRAFT: { label: 'Đang tiếp nhận', color: 'processing' },
  WAITING_FOR_ADDITIONAL_DOCUMENTS: { label: 'Chờ bổ sung', color: 'gold' },
  PENDING_REVIEW: { label: 'Chờ thẩm định', color: 'purple' },
  PENDING_APPRAISAL: { label: 'Chờ thẩm định', color: 'purple' },
  CANCELLED: { label: 'Đã hủy', color: 'error' },
  REJECTED: { label: 'Từ chối', color: 'error' },
};

export function ReceptionPageTitle({
  title,
  subtitle,
  extra,
}: {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
}) {
  return (
    <Flex justify="space-between" align="flex-start" gap={16} wrap>
      <div>
        <Typography.Title level={2} style={{ marginBottom: 4 }}>
          {title}
        </Typography.Title>
        {subtitle ? <Typography.Paragraph type="secondary">{subtitle}</Typography.Paragraph> : null}
      </div>
      {extra}
    </Flex>
  );
}

export function ReceptionLoading() {
  return (
    <Card>
      <Skeleton active paragraph={{ rows: 6 }} />
    </Card>
  );
}

export function ReceptionError({ error, retry }: { error: unknown; retry?: () => void }) {
  const message =
    error instanceof Error ? error.message : 'Không thể tải dữ liệu. Vui lòng thử lại.';
  return (
    <Alert
      type="error"
      showIcon
      title="Đã xảy ra lỗi"
      description={message}
      action={
        retry ? (
          <Button icon={<ReloadOutlined />} onClick={retry}>
            Thử lại
          </Button>
        ) : undefined
      }
    />
  );
}

export function ReceptionStatus({ status }: { status: string }) {
  const item = STATUS[status] ?? { label: status, color: 'blue' };
  return <Tag color={item.color}>{item.label}</Tag>;
}

export function ReceptionMetrics({ metrics }: { metrics: DashboardMetric[] }) {
  return (
    <Row gutter={[16, 16]}>
      {metrics.map((metric) => (
        <Col xs={12} lg={6} key={metric.key}>
          <Card variant="borderless">
            <Statistic title={metric.label} value={metric.value} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}

export function ReceptionApplicationsTable({
  items,
  loading,
  total,
  page = 1,
  pageSize = 10,
  onPage,
  basePath = '/reception/intakes',
}: {
  items: ApplicationRecord[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  onPage?: (page: number, pageSize: number) => void;
  basePath?: string;
}) {
  const navigate = useNavigate();
  const columns: ColumnsType<ApplicationRecord> = [
    { title: 'Mã hồ sơ', dataIndex: 'code', key: 'code', width: 140 },
    { title: 'Công dân', dataIndex: 'citizenName', key: 'citizenName' },
    { title: 'Chính sách', dataIndex: 'policyName', key: 'policyName', responsive: ['md'] },
    {
      title: 'Ngày tiếp nhận',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      render: (value: string) => new Date(value).toLocaleDateString('vi-VN'),
      responsive: ['lg'],
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (value: string) => <ReceptionStatus status={value} />,
    },
    {
      title: '',
      key: 'action',
      width: 110,
      render: (_, item) => (
        <Button type="link" onClick={() => navigate(`${basePath}/${item.id}`)}>
          Chi tiết
        </Button>
      ),
    },
  ];
  return (
    <Table<ApplicationRecord>
      rowKey="id"
      columns={columns}
      dataSource={items}
      loading={loading}
      locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
      pagination={
        onPage
          ? {
              current: page,
              pageSize,
              total: total ?? items.length,
              showSizeChanger: true,
              onChange: onPage,
            }
          : false
      }
      scroll={{ x: 760 }}
    />
  );
}

export function DetailGrid({ items }: { items: Array<{ label: string; value?: ReactNode }> }) {
  return (
    <Row gutter={[16, 16]}>
      {items.map((item) => (
        <Col xs={24} md={12} key={item.label}>
          <Space direction="vertical" size={2}>
            <Typography.Text type="secondary">{item.label}</Typography.Text>
            <Typography.Text strong>{item.value || 'Chưa cập nhật'}</Typography.Text>
          </Space>
        </Col>
      ))}
    </Row>
  );
}
