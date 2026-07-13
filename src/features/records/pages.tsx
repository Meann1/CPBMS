import {
  FileDoneOutlined,
  FolderOpenOutlined,
  PrinterOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Flex,
  Form,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Controller, useForm } from 'react-hook-form';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { RecordsActionPanel } from './RecordsActionPanel';
import {
  useRecordsApplication,
  useRecordsApplications,
  useRecordsDashboard,
  useRecordsTransition,
} from './hooks';
import type { RecordsApplication } from './model';

const statuses: Record<string, [string, string]> = {
  DRAFT: ['Bản nháp', 'default'],
  SUBMITTED: ['Đã nộp', 'blue'],
  SUPPLEMENT_REQUIRED: ['Chờ bổ sung', 'gold'],
  UNDER_REVIEW: ['Đang xử lý', 'processing'],
  APPROVED: ['Đã phê duyệt, chờ ban hành', 'green'],
  CANCELLED: ['Đã hủy', 'error'],
  FINAL_APPROVED: ['Chờ ký số', 'gold'],
  SIGNED: ['Đã ký số', 'green'],
  SIGNED_AWAITING_ISSUANCE: ['Chờ ban hành', 'cyan'],
  DECISION_ISSUED: ['Đã ban hành', 'blue'],
  DECISION_ISSUED_AWAITING_PUBLICATION: ['Chờ công bố', 'purple'],
  RESULT_PUBLISHED: ['Đã công bố', 'green'],
  ARCHIVED: ['Đã lưu trữ', 'default'],
  RETRACTED: ['Đã thu hồi', 'error'],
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

function RecordsTable({
  items,
  loading,
  mode,
  onSelect,
}: {
  items: RecordsApplication[];
  loading?: boolean;
  mode: 'ISSUE' | 'DOCUMENT' | 'ARCHIVE';
  onSelect?: (item: RecordsApplication) => void;
}) {
  const navigate = useNavigate();
  const columns: ColumnsType<RecordsApplication> = [
    { title: 'Mã hồ sơ', dataIndex: 'code', width: 135 },
    { title: 'Công dân', dataIndex: 'citizenName' },
    { title: 'Chính sách', dataIndex: 'policyName', responsive: ['md'] },
    {
      title: 'Số quyết định',
      dataIndex: 'decisionCode',
      responsive: ['lg'],
      render: (value?: string) => value || 'Chưa cấp',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value: string) => <Status value={value} />,
    },
    {
      title: '',
      width: 120,
      render: (_, item) =>
        mode === 'ISSUE' ? (
          <Button type="link" onClick={() => navigate(`/records/decisions/${item.id}/issue`)}>
            Ban hành
          </Button>
        ) : (
          <Button type="link" onClick={() => onSelect?.(item)}>
            Xử lý
          </Button>
        ),
    },
  ];
  return (
    <Table<RecordsApplication>
      rowKey="id"
      columns={columns}
      dataSource={items}
      loading={loading}
      scroll={{ x: 780 }}
      locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
    />
  );
}

export function RecordsDashboardPage() {
  const query = useRecordsDashboard();
  const navigate = useNavigate();
  if (query.isLoading) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Title
        title="Tổng quan văn thư hồ sơ"
        subtitle="Ban hành quyết định, công bố kết quả và lưu trữ hồ sơ sau ký số."
        extra={
          <Button type="primary" onClick={() => navigate('/records/decisions')}>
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
      <Card variant="borderless" title="Hồ sơ mới bàn giao">
        <RecordsTable items={query.data!.recent} mode="ISSUE" />
      </Card>
    </Space>
  );
}

export function DecisionsPage() {
  const [search, setSearch] = useState('');
  const params = useMemo(
    () => ({ search, workflowStage: 'RECORDS_ISSUANCE', page: 1, pageSize: 20 }),
    [search],
  );
  const query = useRecordsApplications(params);
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Quyết định chờ ban hành"
        subtitle="Chỉ xử lý hồ sơ đã được Lãnh đạo xã ký số hợp lệ."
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
        <RecordsTable items={query.data?.items ?? []} loading={query.isLoading} mode="ISSUE" />
      </Card>
    </Space>
  );
}

const issueSchema = z.object({
  decisionCode: z.string().trim().min(3, 'Vui lòng nhập số quyết định.'),
  decisionTitle: z.string().trim().min(5, 'Vui lòng nhập trích yếu.'),
  issueDate: z.string().min(1, 'Vui lòng chọn ngày ban hành.'),
  note: z.string().max(1000).optional(),
});
type IssueForm = z.infer<typeof issueSchema>;

export function DecisionIssuePage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useRecordsApplication(applicationId);
  const mutation = useRecordsTransition(applicationId);
  const navigate = useNavigate();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IssueForm>({
    resolver: zodResolver(issueSchema),
    defaultValues: {
      decisionCode: '',
      decisionTitle: 'Quyết định phê duyệt đối tượng hưởng chính sách',
      issueDate: new Date().toISOString().slice(0, 10),
      note: '',
    },
  });
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  const stage = item.workflowStage ?? item.status;
  const allowed =
    ['RECORDS_ISSUANCE', 'SIGNED', 'SIGNED_AWAITING_ISSUANCE'].includes(stage) &&
    ['APPROVED', 'SIGNED'].includes(item.status);
  const submit = handleSubmit((values) =>
    mutation.mutate(
      { action: 'ISSUE_DECISION', payload: values },
      {
        onSuccess: () => {
          message.success('Ban hành văn bản quyết định thành công.');
          navigate('/records/official-documents');
        },
      },
    ),
  );
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Ban hành quyết định"
        subtitle={`Hồ sơ ${item.code} — văn bản đã ban hành không thể bị ghi đè.`}
      />
      {mutation.isError ? <ErrorState error={mutation.error} /> : null}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card variant="borderless" title="Thông tin quyết định">
            <form onSubmit={submit}>
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Item
                    label="Số quyết định"
                    required
                    validateStatus={errors.decisionCode ? 'error' : undefined}
                    help={errors.decisionCode?.message}
                  >
                    <Controller
                      name="decisionCode"
                      control={control}
                      render={({ field }) => <Input {...field} placeholder="123/QĐ-UBND" />}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item
                    label="Ngày ban hành"
                    required
                    validateStatus={errors.issueDate ? 'error' : undefined}
                    help={errors.issueDate?.message}
                  >
                    <Controller
                      name="issueDate"
                      control={control}
                      render={({ field }) => <Input {...field} type="date" />}
                    />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item
                    label="Trích yếu"
                    required
                    validateStatus={errors.decisionTitle ? 'error' : undefined}
                    help={errors.decisionTitle?.message}
                  >
                    <Controller
                      name="decisionTitle"
                      control={control}
                      render={({ field }) => <Input {...field} />}
                    />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item label="Ghi chú">
                    <Controller
                      name="note"
                      control={control}
                      render={({ field }) => (
                        <Input.TextArea {...field} rows={3} maxLength={1000} showCount />
                      )}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Flex justify="flex-end" gap={12}>
                <Button onClick={() => navigate('/records/decisions')}>Quay lại</Button>
                <Button
                  htmlType="submit"
                  type="primary"
                  disabled={!allowed}
                  loading={mutation.isPending}
                >
                  Ban hành quyết định
                </Button>
              </Flex>
            </form>
          </Card>
        </Col>
        <Col xs={24} lg={9}>
          <Card variant="borderless" title="Kiểm tra trước ban hành">
            <Descriptions
              column={1}
              size="small"
              items={[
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
                  key: 'signature',
                  label: 'Ký số',
                  children: item.signedAt ? (
                    <Tag color="green">
                      Hợp lệ · {new Date(item.signedAt).toLocaleString('vi-VN')}
                    </Tag>
                  ) : (
                    <Tag color="gold">Chờ xác minh</Tag>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </Space>
  );
}

export function OfficialDocumentsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const [selected, setSelected] = useState<RecordsApplication>();
  const query = useRecordsApplications({
    search,
    status,
    view: 'official-documents',
    page: 1,
    pageSize: 30,
  });
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Danh mục văn bản chính thức"
        subtitle="Tra cứu, công bố kết quả hoặc thực hiện quy trình thu hồi có kiểm soát."
        extra={
          <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
            In danh sách
          </Button>
        }
      />
      <Card variant="borderless">
        <Flex gap={12} wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Số quyết định, hồ sơ, công dân"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 380 }}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={status}
            onChange={setStatus}
            style={{ minWidth: 220 }}
            options={[
              { value: 'APPROVED', label: 'Chờ ban hành' },
              { value: 'DECISION_ISSUED', label: 'Đã ban hành' },
              { value: 'ARCHIVED', label: 'Đã lưu trữ' },
            ]}
          />
        </Flex>
      </Card>
      {query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()} /> : null}
      <Card variant="borderless">
        <RecordsTable
          items={query.data?.items ?? []}
          loading={query.isLoading}
          mode="DOCUMENT"
          onSelect={setSelected}
        />
      </Card>
      <Drawer
        title={
          selected ? `Xử lý văn bản ${selected.decisionCode || selected.code}` : 'Xử lý văn bản'
        }
        open={Boolean(selected)}
        width={520}
        onClose={() => setSelected(undefined)}
      >
        {selected ? (
          <Space direction="vertical" style={{ width: '100%' }} size={20}>
            <Descriptions
              column={1}
              bordered
              size="small"
              items={[
                { key: 'citizen', label: 'Công dân', children: selected.citizenName },
                { key: 'policy', label: 'Chính sách', children: selected.policyName },
                {
                  key: 'status',
                  label: 'Trạng thái',
                  children: <Status value={selected.status} />,
                },
                {
                  key: 'issued',
                  label: 'Ngày ban hành',
                  children: selected.issuedAt
                    ? new Date(selected.issuedAt).toLocaleString('vi-VN')
                    : '—',
                },
              ]}
            />
            <RecordsActionPanel application={selected} />
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}

export function ArchivePage() {
  const [view, setView] = useState<'pending' | 'archived'>('pending');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<RecordsApplication>();
  const query = useRecordsApplications({
    search,
    view: 'archive',
    workflowStage: view === 'pending' ? 'RESULT_PUBLICATION' : 'ARCHIVED',
    page: 1,
    pageSize: 30,
  });
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <Title
        title="Lưu trữ hồ sơ"
        subtitle="Hồ sơ chỉ được lưu trữ sau khi quyết định đã ban hành và kết quả đã công bố."
        extra={<FolderOpenOutlined style={{ fontSize: 30, color: '#1677ff' }} />}
      />
      <Card variant="borderless">
        <Flex gap={12} wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Mã hồ sơ hoặc công dân"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 380 }}
          />
          <Select
            value={view}
            onChange={setView}
            style={{ minWidth: 220 }}
            options={[
              { value: 'pending', label: 'Chờ lưu trữ' },
              { value: 'archived', label: 'Đã lưu trữ' },
            ]}
          />
        </Flex>
      </Card>
      {query.isError ? <ErrorState error={query.error} retry={() => void query.refetch()} /> : null}
      <Card variant="borderless">
        <RecordsTable
          items={
            view === 'pending'
              ? (query.data?.items ?? []).filter((item) => Boolean(item.publishedAt))
              : (query.data?.items ?? [])
          }
          loading={query.isLoading}
          mode="ARCHIVE"
          onSelect={setSelected}
        />
      </Card>
      <Drawer
        title={selected ? `Hồ sơ ${selected.code}` : 'Hồ sơ lưu trữ'}
        open={Boolean(selected)}
        width={520}
        onClose={() => setSelected(undefined)}
      >
        {selected ? (
          <Space direction="vertical" style={{ width: '100%' }} size={20}>
            <Alert
              type={selected.status === 'ARCHIVED' ? 'success' : 'info'}
              showIcon
              title={
                selected.status === 'ARCHIVED'
                  ? 'Hồ sơ đã được lưu trữ.'
                  : 'Hồ sơ đã đủ điều kiện lưu trữ.'
              }
            />
            <Descriptions
              column={1}
              bordered
              size="small"
              items={[
                { key: 'citizen', label: 'Công dân', children: selected.citizenName },
                { key: 'policy', label: 'Chính sách', children: selected.policyName },
                { key: 'decision', label: 'Quyết định', children: selected.decisionCode || '—' },
                {
                  key: 'published',
                  label: 'Công bố',
                  children: selected.publishedAt
                    ? new Date(selected.publishedAt).toLocaleString('vi-VN')
                    : 'Đã xác nhận theo workflow',
                },
                {
                  key: 'documents',
                  label: 'Tài liệu',
                  children: `${selected.documents.length} tệp`,
                },
              ]}
            />
            {selected.status !== 'ARCHIVED' ? (
              <RecordsActionPanel application={selected} />
            ) : (
              <Button icon={<FileDoneOutlined />} onClick={() => window.print()}>
                In mục lục hồ sơ
              </Button>
            )}
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}
