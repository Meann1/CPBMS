import {
  FileDoneOutlined,
  PrinterOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Empty,
  Flex,
  Input,
  Progress,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FinalApprovalActionPanel } from './FinalApprovalActionPanel';
import {
  useLeaderApplication,
  useLeaderApplications,
  useLeaderDashboard,
  useLeaderTransition,
} from './hooks';
import type { FinalApplication } from './model';

const statuses: Record<string, [string, string]> = {
  DRAFT: ['Bản nháp', 'default'],
  SUBMITTED: ['Đã nộp', 'blue'],
  SUPPLEMENT_REQUIRED: ['Chờ bổ sung', 'gold'],
  UNDER_REVIEW: ['Đang chờ phê duyệt', 'processing'],
  APPROVED: ['Đã phê duyệt', 'green'],
  DECISION_ISSUED: ['Đã ban hành quyết định', 'success'],
  ARCHIVED: ['Đã lưu trữ', 'default'],
  CANCELLED: ['Đã hủy', 'error'],
  PENDING_FINAL_APPROVAL: ['Chờ phê duyệt cuối', 'magenta'],
  FINAL_APPROVED: ['Đã phê duyệt cuối', 'green'],
  FINAL_APPROVED_AWAITING_SIGNATURE: ['Chờ ký số', 'gold'],
  SIGNED: ['Đã ký số', 'green'],
  SIGNED_AWAITING_ISSUANCE: ['Đã ký, chờ ban hành', 'cyan'],
  REJECTED: ['Từ chối', 'error'],
  RETURNED_FOR_REREVIEW: ['Yêu cầu rà soát lại', 'purple'],
};
function Status({ value }: { value: string }) {
  const current = statuses[value] ?? [value, 'blue'];
  return <Tag color={current[1]}>{current[0]}</Tag>;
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
function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <Alert
      type="error"
      showIcon
      title="Không thể tải dữ liệu"
      description={error instanceof Error ? error.message : 'Vui lòng thử lại.'}
      action={retry ? <Button onClick={retry}>Thử lại</Button> : undefined}
    />
  );
}
function LeaderTable({ items, loading }: { items: FinalApplication[]; loading?: boolean }) {
  const navigate = useNavigate();
  const columns: ColumnsType<FinalApplication> = [
    { title: 'Mã hồ sơ', dataIndex: 'code', width: 135 },
    { title: 'Công dân', dataIndex: 'citizenName' },
    { title: 'Chính sách', dataIndex: 'policyName', responsive: ['md'] },
    {
      title: 'Mức đề xuất',
      dataIndex: 'benefitAmount',
      responsive: ['lg'],
      render: (value?: number) =>
        value === undefined ? '—' : `${value.toLocaleString('vi-VN')} đ`,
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
        <Button type="link" onClick={() => navigate(`/commune-leader/approvals/${item.id}`)}>
          Xem xét
        </Button>
      ),
    },
  ];
  return (
    <Table<FinalApplication>
      rowKey="id"
      columns={columns}
      dataSource={items}
      loading={loading}
      scroll={{ x: 760 }}
      locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
    />
  );
}

export function LeaderDashboardPage() {
  const query = useLeaderDashboard();
  const navigate = useNavigate();
  if (query.isLoading) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Title
        title="Tổng quan Lãnh đạo xã"
        subtitle="Phê duyệt cuối cùng và ký số quyết định theo đúng thẩm quyền."
        extra={
          <Button type="primary" onClick={() => navigate('/commune-leader/approvals')}>
            Mở hàng đợi
          </Button>
        }
      />
      <Row gutter={[16, 16]}>
        {query.data!.metrics.map(
          (
            metric: {
              key?: string;
              label?: string;
              title?: string;
              value?: number;
              count?: number;
            },
            index: number,
          ) => (
            <Col xs={12} lg={6} key={metric.key ?? index}>
              <Card variant="borderless">
                <Statistic
                  title={metric.label ?? metric.title}
                  value={metric.value ?? metric.count ?? 0}
                />
              </Card>
            </Col>
          ),
        )}
      </Row>
      <Card
        variant="borderless"
        title="Hồ sơ chờ quyết định"
        extra={
          <Button type="link" onClick={() => navigate('/commune-leader/approvals')}>
            Xem tất cả
          </Button>
        }
      >
        <LeaderTable items={query.data!.recent} />
      </Card>
    </Space>
  );
}

export function LeaderQueuePage() {
  const [search, setSearch] = useState('');
  const params = useMemo(
    () => ({ search, workflowStage: 'FINAL_APPROVAL', page: 1, pageSize: 20 }),
    [search],
  );
  const query = useLeaderApplications(params);
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Hồ sơ chờ phê duyệt cuối"
        subtitle="Hồ sơ đã có kết quả thẩm định và ý kiến của Trưởng phòng."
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
        <LeaderTable items={query.data?.items ?? []} loading={query.isLoading} />
      </Card>
    </Space>
  );
}

export function FinalReviewPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useLeaderApplication(applicationId);
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title={`Phê duyệt cuối hồ sơ ${item.code}`}
        subtitle="Xem toàn bộ hồ sơ, kết quả thẩm định và ý kiến Trưởng phòng trước khi ra quyết định."
        extra={<Status value={item.status} />}
      />
      <Card variant="borderless">
        <Row gutter={[16, 16]}>
          {[
            ['Công dân', item.citizenName],
            ['Số định danh', item.citizenId],
            ['Chính sách', item.policyName],
            ['Ngày nộp', new Date(item.submittedAt).toLocaleString('vi-VN')],
          ].map(([label, value]) => (
            <Col xs={24} md={12} key={label}>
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
            key: 'review',
            label: 'Kết quả rà soát',
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card variant="borderless" title="Thẩm định">
                    <Statistic
                      title="Điều kiện"
                      value={
                        item.eligibilityResult === 'ELIGIBLE'
                          ? 'Đủ điều kiện'
                          : (item.eligibilityResult ?? 'Chưa kết luận')
                      }
                    />
                    <Statistic title="Mức đề xuất" value={item.benefitAmount ?? 0} suffix="đ" />
                    <Typography.Paragraph style={{ marginTop: 16 }}>
                      {item.appraisalNote || 'Chưa có kết luận.'}
                    </Typography.Paragraph>
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card variant="borderless" title="Ý kiến Trưởng phòng">
                    <Typography.Paragraph>
                      {item.headOpinion || 'Chưa có ý kiến.'}
                    </Typography.Paragraph>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'documents',
            label: `Tài liệu (${item.documents.length})`,
            children: (
              <Card variant="borderless">
                <Table
                  rowKey="id"
                  pagination={false}
                  dataSource={item.documents}
                  columns={[
                    { title: 'Tài liệu', dataIndex: 'name' },
                    {
                      title: 'Xác minh',
                      dataIndex: 'verified',
                      render: (value) => (
                        <Tag color={value ? 'green' : 'gold'}>
                          {value ? 'Đã xác minh' : 'Cần kiểm tra'}
                        </Tag>
                      ),
                    },
                    { title: '', render: () => <Button type="link">Xem</Button> },
                  ]}
                />
              </Card>
            ),
          },
          {
            key: 'history',
            label: 'Lịch sử',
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
      <Card variant="borderless" title="Quyết định cuối cùng">
        <FinalApprovalActionPanel application={item} />
      </Card>
    </Space>
  );
}

export function SignDecisionPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useLeaderApplication(applicationId);
  const mutation = useLeaderTransition(applicationId);
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState(0);
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  const stage = item.workflowStage ?? item.status;
  const allowed =
    ['SIGNING', 'FINAL_APPROVED', 'FINAL_APPROVED_AWAITING_SIGNATURE'].includes(stage) &&
    ['APPROVED', 'FINAL_APPROVED'].includes(item.status);
  const sign = () => {
    setProgress(30);
    mutation.mutate(
      { action: 'SIGN_DECISION', payload: { confirmation: true } },
      {
        onSuccess: () => {
          setProgress(100);
          message.success('Ký số văn bản thành công.');
          navigate(`/commune-leader/approvals/${applicationId}/decision`);
        },
        onError: () => setProgress(0),
      },
    );
  };
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Ký số quyết định"
        subtitle={`Hồ sơ ${item.code} — thao tác mô phỏng dịch vụ ký số thay thế được.`}
        extra={<SafetyCertificateOutlined style={{ fontSize: 32, color: '#1677ff' }} />}
      />
      {mutation.isError ? <ErrorState error={mutation.error} /> : null}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card variant="borderless" title="Bản dự thảo quyết định">
            <Descriptions
              bordered
              column={1}
              size="small"
              items={[
                { key: 'application', label: 'Mã hồ sơ', children: item.code },
                { key: 'citizen', label: 'Đối tượng', children: item.citizenName },
                { key: 'policy', label: 'Chính sách', children: item.policyName },
                {
                  key: 'amount',
                  label: 'Mức trợ cấp',
                  children:
                    item.benefitAmount === undefined
                      ? 'Theo quyết định'
                      : `${item.benefitAmount.toLocaleString('vi-VN')} đồng`,
                },
                {
                  key: 'head',
                  label: 'Ý kiến Trưởng phòng',
                  children: item.headOpinion || 'Đã thống nhất trình phê duyệt',
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card variant="borderless" title="Xác nhận ký">
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              <Alert
                type="info"
                showIcon
                title="Dịch vụ ký số mô phỏng"
                description="Không lưu khóa riêng, chứng thư số hoặc mã PIN thật trên trình duyệt."
              />
              <Checkbox
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              >
                Tôi đã kiểm tra nội dung và xác nhận ký.
              </Checkbox>
              {mutation.isPending ? <Progress percent={progress || 65} status="active" /> : null}
              <Button
                block
                type="primary"
                size="large"
                icon={<SafetyCertificateOutlined />}
                disabled={!confirmed || !allowed}
                loading={mutation.isPending}
                onClick={sign}
              >
                Ký số quyết định
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </Space>
  );
}

export function DecisionPreviewPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useLeaderApplication(applicationId);
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Bản xem trước quyết định"
        subtitle="Văn bản đã ký được chuyển sang hàng đợi ban hành, không thể bị ghi đè."
        extra={
          <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
            In quyết định
          </Button>
        }
      />
      <Card variant="borderless" style={{ maxWidth: 900, width: '100%', margin: '0 auto' }}>
        <Flex vertical align="center">
          <Typography.Text strong>ỦY BAN NHÂN DÂN CẤP XÃ</Typography.Text>
          <Typography.Title level={2}>QUYẾT ĐỊNH</Typography.Title>
          <Typography.Text>Số: {item.decisionCode || 'Dự kiến cấp khi ban hành'}</Typography.Text>
        </Flex>
        <Typography.Paragraph style={{ marginTop: 32 }}>
          Về việc phê duyệt đối tượng hưởng chính sách <strong>{item.policyName}</strong>.
        </Typography.Paragraph>
        <Typography.Title level={4}>QUYẾT ĐỊNH:</Typography.Title>
        <Typography.Paragraph>
          <strong>Điều 1.</strong> Phê duyệt ông/bà <strong>{item.citizenName}</strong>, số định
          danh {item.citizenId || '—'}, được hưởng chính sách nêu trên
          {item.benefitAmount !== undefined
            ? ` với mức ${item.benefitAmount.toLocaleString('vi-VN')} đồng`
            : ''}
          .
        </Typography.Paragraph>
        <Typography.Paragraph>
          <strong>Điều 2.</strong> Các bộ phận có liên quan chịu trách nhiệm thi hành quyết định
          này.
        </Typography.Paragraph>
        <Flex justify="flex-end" style={{ marginTop: 48 }}>
          <Space direction="vertical" align="center">
            <Typography.Text strong>TM. ỦY BAN NHÂN DÂN</Typography.Text>
            <Typography.Text>CHỦ TỊCH</Typography.Text>
            <Tag color="green" icon={<FileDoneOutlined />}>
              Đã ký số
            </Tag>
            <Typography.Text>
              {item.signedAt
                ? new Date(item.signedAt).toLocaleString('vi-VN')
                : 'Chữ ký số mô phỏng hợp lệ'}
            </Typography.Text>
          </Space>
        </Flex>
      </Card>
    </Space>
  );
}
