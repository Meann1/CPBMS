import { CheckCircleOutlined, HistoryOutlined, SearchOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppraisalActionPanel } from './AppraisalActionPanel';
import { useAppraisalApplication, useAppraisalApplications, useAppraisalDashboard } from './hooks';
import type { AppraisalApplication, AppraisalDocument } from './model';

const statusMap: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Bản nháp', color: 'default' },
  SUBMITTED: { label: 'Đã nộp', color: 'blue' },
  SUPPLEMENT_REQUIRED: { label: 'Chờ bổ sung', color: 'gold' },
  UNDER_REVIEW: { label: 'Đang thẩm định', color: 'processing' },
  APPROVED: { label: 'Đã phê duyệt', color: 'green' },
  DECISION_ISSUED: { label: 'Đã ban hành quyết định', color: 'success' },
  ARCHIVED: { label: 'Đã lưu trữ', color: 'default' },
  CANCELLED: { label: 'Đã hủy', color: 'error' },
  PENDING_REVIEW: { label: 'Chờ thẩm định', color: 'processing' },
  PENDING_APPRAISAL: { label: 'Chờ thẩm định', color: 'processing' },
  WAITING_FOR_ADDITIONAL_DOCUMENTS: { label: 'Chờ bổ sung', color: 'gold' },
  PENDING_HEAD_REVIEW: { label: 'Đã trình Trưởng phòng', color: 'purple' },
  REJECTED: { label: 'Từ chối', color: 'error' },
};

function Status({ value }: { value: string }) {
  const status = statusMap[value] ?? { label: value, color: 'blue' };
  return <Tag color={status.color}>{status.label}</Tag>;
}

function Title({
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

function Loading() {
  return (
    <Card>
      <Skeleton active paragraph={{ rows: 7 }} />
    </Card>
  );
}

function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      type="error"
      showIcon
      title="Không thể tải dữ liệu"
      description={error instanceof Error ? error.message : 'Vui lòng thử lại.'}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  );
}

function ApplicationsTable({
  items,
  loading,
  basePath = '/appraisal/applications',
}: {
  items: AppraisalApplication[];
  loading?: boolean;
  basePath?: string;
}) {
  const navigate = useNavigate();
  const columns: ColumnsType<AppraisalApplication> = [
    { title: 'Mã hồ sơ', dataIndex: 'code', width: 135 },
    { title: 'Công dân', dataIndex: 'citizenName' },
    { title: 'Chính sách', dataIndex: 'policyName', responsive: ['md'] },
    {
      title: 'Ngày nộp',
      dataIndex: 'submittedAt',
      responsive: ['lg'],
      render: (value: string) => new Date(value).toLocaleDateString('vi-VN'),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value: string) => <Status value={value} />,
    },
    {
      title: '',
      width: 110,
      render: (_, item) => (
        <Button type="link" onClick={() => navigate(`${basePath}/${item.id}`)}>
          Thẩm định
        </Button>
      ),
    },
  ];
  return (
    <Table<AppraisalApplication>
      rowKey="id"
      dataSource={items}
      columns={columns}
      loading={loading}
      scroll={{ x: 760 }}
      locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
    />
  );
}

export function AppraisalDashboardPage() {
  const query = useAppraisalDashboard();
  const navigate = useNavigate();
  if (query.isLoading) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Title
        title="Tổng quan thẩm định"
        subtitle="Theo dõi hồ sơ cần đánh giá điều kiện, tính quyền lợi và trình Trưởng phòng."
        extra={
          <Button type="primary" onClick={() => navigate('/appraisal/applications')}>
            Mở hàng đợi
          </Button>
        }
      />
      <Row gutter={[16, 16]}>
        {query.data!.metrics.map((metric) => (
          <Col xs={12} lg={6} key={metric.key}>
            <Card variant="borderless">
              <Statistic title={metric.label} value={metric.value} />
            </Card>
          </Col>
        ))}
      </Row>
      <Card
        variant="borderless"
        title="Hồ sơ cần ưu tiên"
        extra={
          <Button type="link" onClick={() => navigate('/appraisal/applications')}>
            Xem tất cả
          </Button>
        }
      >
        <ApplicationsTable items={query.data!.recent} />
      </Card>
    </Space>
  );
}

export function AppraisalQueuePage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const params = useMemo(
    () => ({ search, status, workflowStage: 'APPRAISAL', page: 1, pageSize: 20 }),
    [search, status],
  );
  const query = useAppraisalApplications(params);
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Hồ sơ chờ thẩm định"
        subtitle="Chỉ hiển thị hồ sơ đã được bộ phận tiếp nhận bàn giao vào hàng đợi của bạn."
      />
      <Card variant="borderless">
        <Flex gap={12} wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Mã hồ sơ, công dân"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 360 }}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={status}
            onChange={setStatus}
            style={{ minWidth: 220 }}
            options={[
              { value: 'UNDER_REVIEW', label: 'Chờ thẩm định' },
              { value: 'SUPPLEMENT_REQUIRED', label: 'Chờ bổ sung' },
            ]}
          />
        </Flex>
      </Card>
      {query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()} /> : null}
      <Card variant="borderless">
        <ApplicationsTable items={query.data?.items ?? []} loading={query.isLoading} />
      </Card>
    </Space>
  );
}

export function AppraisalDetailPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useAppraisalApplication(applicationId);
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  const documentColumns: ColumnsType<AppraisalDocument> = [
    { title: 'Tài liệu', dataIndex: 'name' },
    { title: 'Loại', dataIndex: 'type' },
    {
      title: 'OCR/kiểm tra',
      dataIndex: 'verified',
      render: (verified: boolean) =>
        verified ? (
          <Tag color="green" icon={<CheckCircleOutlined />}>
            Đã xác minh
          </Tag>
        ) : (
          <Tag color="gold">Cần kiểm tra</Tag>
        ),
    },
    { title: '', render: () => <Button type="link">Xem</Button> },
  ];
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title={`Thẩm định hồ sơ ${item.code}`}
        subtitle="Kiểm tra đầy đủ chứng cứ trước khi lưu kết quả hoặc chuyển cấp phê duyệt."
        extra={<Status value={item.status} />}
      />
      <Card variant="borderless">
        <Row gutter={[16, 16]}>
          {[
            ['Công dân', item.citizenName],
            ['Số định danh', item.citizenId],
            ['Chính sách', item.policyName],
            ['Địa chỉ', item.address],
            ['Số thành viên hộ', item.householdSize],
            ['Ngày nộp', new Date(item.submittedAt).toLocaleString('vi-VN')],
          ].map(([label, value]) => (
            <Col xs={24} md={12} key={String(label)}>
              <Typography.Text type="secondary">{label}</Typography.Text>
              <br />
              <Typography.Text strong>{value || 'Chưa cập nhật'}</Typography.Text>
            </Col>
          ))}
        </Row>
      </Card>
      <Tabs
        items={[
          {
            key: 'documents',
            label: `Tài liệu (${item.documents.length})`,
            children: (
              <Card variant="borderless">
                <Table<AppraisalDocument>
                  rowKey="id"
                  pagination={false}
                  dataSource={item.documents}
                  columns={documentColumns}
                  locale={{ emptyText: <Empty description="Chưa có tài liệu." /> }}
                />
              </Card>
            ),
          },
          {
            key: 'history',
            label: 'Lịch sử xử lý',
            children: (
              <Card variant="borderless">
                {item.history.length ? (
                  <Timeline
                    items={item.history.map((entry) => ({
                      children: (
                        <>
                          <Typography.Text strong>{entry.action}</Typography.Text>
                          <br />
                          <Typography.Text type="secondary">
                            {entry.actor} · {entry.role} ·{' '}
                            {new Date(entry.timestamp).toLocaleString('vi-VN')}
                          </Typography.Text>
                          {entry.note ? (
                            <Typography.Paragraph>{entry.note}</Typography.Paragraph>
                          ) : null}
                        </>
                      ),
                    }))}
                  />
                ) : (
                  <Empty description="Chưa có lịch sử." />
                )}
              </Card>
            ),
          },
        ]}
      />
      <Card variant="borderless" title="Kết quả và thao tác thẩm định">
        <AppraisalActionPanel application={item} />
      </Card>
    </Space>
  );
}

export function AppraisalHistoryPage() {
  const [search, setSearch] = useState('');
  const query = useAppraisalApplications({ search, history: true, page: 1, pageSize: 30 });
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Lịch sử thẩm định"
        subtitle="Tra cứu các hồ sơ đã lưu kết quả, trình duyệt hoặc kết thúc tại bước thẩm định."
        extra={<HistoryOutlined style={{ fontSize: 28, color: '#1677ff' }} />}
      />
      <Card variant="borderless">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Mã hồ sơ hoặc công dân"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ maxWidth: 380 }}
        />
      </Card>
      {query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()} /> : null}
      <Card variant="borderless">
        <ApplicationsTable items={query.data?.items ?? []} loading={query.isLoading} />
      </Card>
    </Space>
  );
}
