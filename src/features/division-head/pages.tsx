import { PlusOutlined, SearchOutlined, SendOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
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
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { Controller, useForm } from 'react-hook-form';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { HeadActionPanel } from './HeadActionPanel';
import {
  useBenefitRules,
  useHeadApplication,
  useHeadApplications,
  useHeadDashboard,
  usePolicies,
  usePolicy,
  usePublishPolicy,
  useSaveBenefitRule,
  useSavePolicy,
} from './hooks';
import type { BenefitRuleRecord, HeadApplication, PolicyRecord } from './model';

function PageTitle({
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
function AppStatus({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    DRAFT: ['Bản nháp', 'default'],
    SUBMITTED: ['Đã nộp', 'blue'],
    SUPPLEMENT_REQUIRED: ['Chờ bổ sung', 'gold'],
    UNDER_REVIEW: ['Đang rà soát', 'processing'],
    APPROVED: ['Đã phê duyệt', 'green'],
    DECISION_ISSUED: ['Đã ban hành quyết định', 'success'],
    ARCHIVED: ['Đã lưu trữ', 'default'],
    CANCELLED: ['Đã hủy', 'error'],
    PENDING_HEAD_REVIEW: ['Chờ Trưởng phòng rà soát', 'purple'],
    PENDING_FINAL_APPROVAL: ['Đã trình Lãnh đạo xã', 'magenta'],
    REJECTED: ['Từ chối', 'error'],
  };
  const value = map[status] ?? [status, 'blue'];
  return <Tag color={value[1]}>{value[0]}</Tag>;
}
function PolicyStatus({ policy }: { policy: PolicyRecord }) {
  return (
    <Tag color={policy.published ? 'green' : policy.status === 'ACTIVE' ? 'blue' : 'default'}>
      {policy.published
        ? 'Đã công khai'
        : policy.status === 'ACTIVE'
          ? 'Đang hiệu lực'
          : policy.status === 'DRAFT'
            ? 'Bản nháp'
            : policy.status}
    </Tag>
  );
}

function HeadTable({ items, loading }: { items: HeadApplication[]; loading?: boolean }) {
  const navigate = useNavigate();
  const columns: ColumnsType<HeadApplication> = [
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
      render: (value: string) => <AppStatus status={value} />,
    },
    {
      title: '',
      width: 110,
      render: (_, item) => (
        <Button type="link" onClick={() => navigate(`/division-head/reviews/${item.id}`)}>
          Rà soát
        </Button>
      ),
    },
  ];
  return (
    <Table<HeadApplication>
      rowKey="id"
      dataSource={items}
      columns={columns}
      loading={loading}
      scroll={{ x: 760 }}
      locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
    />
  );
}

export function HeadDashboardPage() {
  const query = useHeadDashboard();
  const navigate = useNavigate();
  if (query.isLoading) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <PageTitle
        title="Tổng quan Trưởng phòng"
        subtitle="Rà soát kết quả thẩm định, quyền lợi đề xuất và quản trị chính sách."
        extra={
          <Button type="primary" onClick={() => navigate('/division-head/reviews')}>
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
        title="Hồ sơ chờ xử lý"
        extra={
          <Button type="link" onClick={() => navigate('/division-head/reviews')}>
            Xem tất cả
          </Button>
        }
      >
        <HeadTable items={query.data!.recent} />
      </Card>
    </Space>
  );
}

export function HeadQueuePage() {
  const [search, setSearch] = useState('');
  const params = useMemo(
    () => ({ search, workflowStage: 'HEAD_REVIEW', page: 1, pageSize: 20 }),
    [search],
  );
  const query = useHeadApplications(params);
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Hồ sơ chờ Trưởng phòng rà soát"
        subtitle="Chỉ hồ sơ đã hoàn thành thẩm định và tính quyền lợi mới xuất hiện tại đây."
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
        <HeadTable items={query.data?.items ?? []} loading={query.isLoading} />
      </Card>
    </Space>
  );
}

export function HeadReviewPage() {
  const { applicationId = '' } = useParams<{ applicationId: string }>();
  const query = useHeadApplication(applicationId);
  if (query.isLoading) return <Loading />;
  if (query.isError || !query.data)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title={`Rà soát hồ sơ ${item.code}`}
        subtitle="Đối chiếu hồ sơ gốc, kết quả thẩm định và tính quyền lợi trước khi trình Lãnh đạo xã."
        extra={<AppStatus status={item.status} />}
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
            key: 'appraisal',
            label: 'Kết quả thẩm định',
            children: (
              <Card variant="borderless">
                <Row gutter={[16, 16]}>
                  <Col xs={24} md={8}>
                    <Statistic
                      title="Điều kiện"
                      value={
                        item.eligibilityResult === 'ELIGIBLE'
                          ? 'Đủ điều kiện'
                          : (item.eligibilityResult ?? 'Chưa kết luận')
                      }
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Statistic
                      title="Mức trợ cấp đề xuất"
                      value={item.benefitAmount ?? 0}
                      suffix="đ"
                    />
                  </Col>
                  <Col span={24}>
                    <Typography.Text type="secondary">Kết luận</Typography.Text>
                    <Typography.Paragraph>
                      {item.appraisalNote || 'Chưa có kết luận.'}
                    </Typography.Paragraph>
                  </Col>
                </Row>
              </Card>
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
                            {entry.actor} · {new Date(entry.timestamp).toLocaleString('vi-VN')}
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
      <Card variant="borderless" title="Quyết định cấp Trưởng phòng">
        <HeadActionPanel application={item} />
      </Card>
    </Space>
  );
}

export function PolicyAdminListPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const query = usePolicies({ search, status });
  const publish = usePublishPolicy();
  const navigate = useNavigate();
  const columns: ColumnsType<PolicyRecord> = [
    { title: 'Mã', dataIndex: 'code', width: 130 },
    { title: 'Tên chính sách', dataIndex: 'name' },
    { title: 'Nhóm', dataIndex: 'category', responsive: ['md'] },
    {
      title: 'Hiệu lực',
      dataIndex: 'effectiveDate',
      responsive: ['lg'],
      render: (value: string) => new Date(value).toLocaleDateString('vi-VN'),
    },
    { title: 'Trạng thái', render: (_, item) => <PolicyStatus policy={item} /> },
    {
      title: '',
      width: 190,
      render: (_, item) => (
        <Space>
          <Button type="link" onClick={() => navigate(`/division-head/policies/${item.id}/edit`)}>
            Chỉnh sửa
          </Button>
          {!item.published ? (
            <Button
              type="link"
              icon={<SendOutlined />}
              loading={publish.isPending}
              onClick={() =>
                publish.mutate(item.id, {
                  onSuccess: () =>
                    message.success('Chính sách đã được công khai trên cổng thông tin.'),
                })
              }
            >
              Công bố
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Quản lý chính sách"
        subtitle="Tạo phiên bản, quản lý phạm vi tài liệu và công bố chính sách hợp lệ."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/division-head/policies/new')}
          >
            Tạo chính sách
          </Button>
        }
      />
      <Card variant="borderless">
        <Flex gap={12} wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Mã hoặc tên chính sách"
            style={{ maxWidth: 360 }}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={status}
            onChange={setStatus}
            style={{ minWidth: 180 }}
            options={[
              { value: 'DRAFT', label: 'Bản nháp' },
              { value: 'ACTIVE', label: 'Đang hiệu lực' },
              { value: 'INACTIVE', label: 'Ngừng áp dụng' },
            ]}
          />
        </Flex>
      </Card>
      {query.isError || publish.isError ? (
        <ErrorState error={query.error ?? publish.error} retry={() => void query.refetch()} />
      ) : null}
      <Card variant="borderless">
        <Table<PolicyRecord>
          rowKey="id"
          columns={columns}
          dataSource={query.data?.items ?? []}
          loading={query.isLoading}
          scroll={{ x: 760 }}
          locale={{ emptyText: <Empty description="Không có dữ liệu." /> }}
        />
      </Card>
    </Space>
  );
}

const policySchema = z.object({
  code: z.string().trim().min(2, 'Vui lòng nhập mã chính sách.'),
  name: z.string().trim().min(5, 'Vui lòng nhập tên chính sách.'),
  category: z.string().min(1, 'Vui lòng chọn nhóm.'),
  effectiveDate: z.string().min(1, 'Vui lòng chọn ngày hiệu lực.'),
  expiryDate: z.string().optional(),
  legalBasis: z.string().trim().min(5, 'Vui lòng nhập căn cứ pháp lý.'),
  applicableArea: z.string().trim().min(2, 'Vui lòng nhập phạm vi áp dụng.'),
  description: z.string().trim().min(10, 'Mô tả tối thiểu 10 ký tự.'),
});
type PolicyFormValue = z.infer<typeof policySchema>;

function PolicyEditor({ policy }: { policy?: PolicyRecord }) {
  const mutation = useSavePolicy(policy?.id);
  const navigate = useNavigate();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PolicyFormValue>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      code: policy?.code ?? '',
      name: policy?.name ?? '',
      category: policy?.category ?? '',
      effectiveDate: policy?.effectiveDate?.slice(0, 10) ?? '',
      expiryDate: policy?.expiryDate?.slice(0, 10) ?? '',
      legalBasis: policy?.legalBasis ?? '',
      applicableArea: policy?.applicableArea ?? '',
      description: policy?.description ?? '',
    },
  });
  const submit = handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: () => {
        message.success('Lưu thông tin chính sách thành công.');
        navigate('/division-head/policies');
      },
    }),
  );
  return (
    <>
      <Card variant="borderless">
        <form onSubmit={submit}>
          <Row gutter={16}>
            {[
              { name: 'code' as const, label: 'Mã chính sách' },
              { name: 'name' as const, label: 'Tên chính sách' },
            ].map((field) => (
              <Col xs={24} md={12} key={field.name}>
                <Form.Item
                  label={field.label}
                  required
                  validateStatus={errors[field.name] ? 'error' : undefined}
                  help={errors[field.name]?.message}
                >
                  <Controller
                    name={field.name}
                    control={control}
                    render={({ field: input }) => <Input {...input} />}
                  />
                </Form.Item>
              </Col>
            ))}
            <Col xs={24} md={12}>
              <Form.Item
                label="Nhóm chính sách"
                required
                validateStatus={errors.category ? 'error' : undefined}
                help={errors.category?.message}
              >
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <Select
                      {...field}
                      options={[
                        { value: 'NCC', label: 'Người có công' },
                        { value: 'BTXH', label: 'Bảo trợ xã hội' },
                        { value: 'OTHER', label: 'Hỗ trợ khác' },
                      ]}
                    />
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Ngày hiệu lực" required>
                <Controller
                  name="effectiveDate"
                  control={control}
                  render={({ field }) => <Input {...field} type="date" />}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Ngày hết hiệu lực">
                <Controller
                  name="expiryDate"
                  control={control}
                  render={({ field }) => <Input {...field} type="date" />}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                label="Căn cứ pháp lý"
                required
                validateStatus={errors.legalBasis ? 'error' : undefined}
                help={errors.legalBasis?.message}
              >
                <Controller
                  name="legalBasis"
                  control={control}
                  render={({ field }) => <Input.TextArea {...field} rows={3} />}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                label="Phạm vi áp dụng"
                required
                validateStatus={errors.applicableArea ? 'error' : undefined}
                help={errors.applicableArea?.message}
              >
                <Controller
                  name="applicableArea"
                  control={control}
                  render={({ field }) => <Input {...field} />}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                label="Mô tả và phạm vi giấy tờ"
                required
                validateStatus={errors.description ? 'error' : undefined}
                help={errors.description?.message}
              >
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <Input.TextArea {...field} rows={5} maxLength={3000} showCount />
                  )}
                />
              </Form.Item>
            </Col>
          </Row>
          <Flex justify="flex-end" gap={12}>
            <Button onClick={() => navigate('/division-head/policies')}>Hủy</Button>
            <Button htmlType="submit" type="primary" loading={mutation.isPending}>
              Lưu chính sách
            </Button>
          </Flex>
        </form>
      </Card>
      {mutation.isError ? <ErrorState error={mutation.error} /> : null}
    </>
  );
}

export function PolicyFormPage() {
  const { policyId } = useParams<{ policyId?: string }>();
  const query = usePolicy(policyId ?? '');
  if (policyId && query.isLoading) return <Loading />;
  if (policyId && (query.isError || !query.data))
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title={policyId ? 'Cập nhật chính sách' : 'Tạo chính sách'}
        subtitle="Thông tin pháp lý, thời gian hiệu lực và phạm vi giấy tờ được lưu theo phiên bản."
      />
      <PolicyEditor key={query.data?.id ?? 'new'} policy={query.data} />
    </Space>
  );
}

const ruleSchema = z.object({
  policyId: z.string().min(1, 'Vui lòng chọn chính sách.'),
  name: z.string().trim().min(3, 'Vui lòng nhập tên quy tắc.'),
  formula: z.string().trim().min(1, 'Vui lòng nhập công thức.'),
  rate: z.number().nonnegative('Mức trợ cấp không được âm.'),
  effectiveDate: z.string().min(1, 'Vui lòng chọn ngày hiệu lực.'),
  status: z.string().min(1),
});
type RuleFormValue = z.infer<typeof ruleSchema>;

export function BenefitRulesPage() {
  const [policyId, setPolicyId] = useState<string>();
  const policies = usePolicies({});
  const rules = useBenefitRules(policyId);
  const mutation = useSaveBenefitRule();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RuleFormValue>({
    resolver: zodResolver(ruleSchema),
    defaultValues: {
      policyId: '',
      name: '',
      formula: '',
      rate: 0,
      effectiveDate: '',
      status: 'DRAFT',
    },
  });
  const submit = handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: () => {
        message.success('Lưu quy tắc tính trợ cấp thành công.');
        reset();
      },
    }),
  );
  const columns: ColumnsType<BenefitRuleRecord> = [
    { title: 'Tên quy tắc', dataIndex: 'name' },
    { title: 'Phiên bản', dataIndex: 'version' },
    { title: 'Công thức', dataIndex: 'formula', ellipsis: true },
    {
      title: 'Mức',
      dataIndex: 'rate',
      render: (value: number) => `${value.toLocaleString('vi-VN')} đ`,
    },
    { title: 'Hiệu lực', dataIndex: 'effectiveDate', responsive: ['md'] },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value) => (
        <Tag color={value === 'ACTIVE' ? 'green' : 'default'}>
          {value === 'ACTIVE' ? 'Đang áp dụng' : 'Bản nháp'}
        </Tag>
      ),
    },
  ];
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Quy tắc và mức trợ cấp"
        subtitle="Mỗi thay đổi tạo một phiên bản mới; kết quả lịch sử vẫn liên kết phiên bản cũ."
      />
      <Card variant="borderless">
        <Select
          allowClear
          showSearch
          placeholder="Lọc theo chính sách"
          value={policyId}
          onChange={setPolicyId}
          style={{ minWidth: 320 }}
          options={(policies.data?.items ?? []).map((item) => ({
            value: item.id,
            label: `${item.code} — ${item.name}`,
          }))}
        />
      </Card>
      {rules.isError || policies.isError || mutation.isError ? (
        <ErrorState
          error={rules.error ?? policies.error ?? mutation.error}
          retry={() => {
            void rules.refetch();
            void policies.refetch();
          }}
        />
      ) : null}
      <Card variant="borderless" title="Danh sách phiên bản">
        <Table<BenefitRuleRecord>
          rowKey="id"
          columns={columns}
          dataSource={rules.data ?? []}
          loading={rules.isLoading}
          locale={{ emptyText: <Empty description="Chưa có quy tắc." /> }}
        />
      </Card>
      <Card variant="borderless" title="Tạo quy tắc mới">
        <form onSubmit={submit}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                label="Chính sách"
                required
                validateStatus={errors.policyId ? 'error' : undefined}
                help={errors.policyId?.message}
              >
                <Controller
                  name="policyId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      {...field}
                      options={(policies.data?.items ?? []).map((item) => ({
                        value: item.id,
                        label: `${item.code} — ${item.name}`,
                      }))}
                    />
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Tên quy tắc" required>
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => <Input {...field} />}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Mức trợ cấp cơ sở" required>
                <Controller
                  name="rate"
                  control={control}
                  render={({ field }) => (
                    <InputNumber<number>
                      {...field}
                      min={0}
                      style={{ width: '100%' }}
                      addonAfter="đồng"
                    />
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Ngày hiệu lực" required>
                <Controller
                  name="effectiveDate"
                  control={control}
                  render={({ field }) => <Input {...field} type="date" />}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={6}>
              <Form.Item label="Trạng thái">
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <Select
                      {...field}
                      options={[
                        { value: 'DRAFT', label: 'Bản nháp' },
                        { value: 'ACTIVE', label: 'Kích hoạt' },
                      ]}
                    />
                  )}
                />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                label="Công thức"
                required
                validateStatus={errors.formula ? 'error' : undefined}
                help={errors.formula?.message}
              >
                <Controller
                  name="formula"
                  control={control}
                  render={({ field }) => (
                    <Input.TextArea {...field} rows={3} placeholder="baseRate * coefficient" />
                  )}
                />
              </Form.Item>
            </Col>
          </Row>
          <Flex justify="flex-end">
            <Button htmlType="submit" type="primary" loading={mutation.isPending}>
              Kiểm tra và lưu quy tắc
            </Button>
          </Flex>
        </form>
      </Card>
    </Space>
  );
}
