import {
  FilePdfOutlined,
  InboxOutlined,
  PlusOutlined,
  PrinterOutlined,
  ScanOutlined,
  SearchOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Flex,
  Form,
  Input,
  Progress,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Timeline,
  Typography,
  message,
} from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { ReceptionActionPanel } from './ReceptionActionPanel';
import {
  useConfirmOcr,
  useCreateIntake,
  useDocumentUpload,
  useOcr,
  useReceptionApplication,
  useReceptionApplications,
  useReceptionDashboard,
  useReceptionTransition,
} from './hooks';
import type { DocumentRecord, OcrResult } from './model';
import {
  DetailGrid,
  ReceptionApplicationsTable,
  ReceptionError,
  ReceptionLoading,
  ReceptionMetrics,
  ReceptionPageTitle,
  ReceptionStatus,
} from './ui';

const intakeSchema = z.object({
  citizenName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.'),
  citizenId: z
    .string()
    .trim()
    .regex(/^\d{9,12}$/, 'Số định danh phải gồm 9–12 chữ số.'),
  phone: z
    .string()
    .trim()
    .regex(/^0\d{9}$/, 'Số điện thoại không hợp lệ.'),
  address: z.string().trim().min(5, 'Vui lòng nhập địa chỉ.'),
  policyId: z.string().min(1, 'Vui lòng chọn chính sách.'),
  notes: z.string().max(1000).optional(),
});

type IntakeForm = z.infer<typeof intakeSchema>;

const uploadSchema = z.object({
  description: z.string().trim().min(2, 'Vui lòng nhập mô tả tài liệu.'),
});
type UploadForm = z.infer<typeof uploadSchema>;

function FieldError({ message: error }: { message?: string }) {
  return error ? <Typography.Text type="danger">{error}</Typography.Text> : null;
}

function useReceptionId() {
  const params = useParams<{ intakeId?: string; applicationId?: string }>();
  return params.intakeId ?? params.applicationId ?? '';
}

export function ReceptionDashboardPage() {
  const query = useReceptionDashboard();
  const navigate = useNavigate();
  if (query.isLoading) return <ReceptionLoading />;
  if (query.isError)
    return <ReceptionError error={query.error} retry={() => void query.refetch()} />;
  const data = query.data!;
  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title="Tổng quan tiếp nhận"
        subtitle="Theo dõi hồ sơ tại quầy, yêu cầu bổ sung và bàn giao thẩm định."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/reception/intakes/new')}
          >
            Tạo hồ sơ tiếp nhận
          </Button>
        }
      />
      <ReceptionMetrics metrics={data.metrics} />
      <Card
        title="Hồ sơ gần đây"
        variant="borderless"
        extra={
          <Button type="link" onClick={() => navigate('/reception/intakes')}>
            Xem tất cả
          </Button>
        }
      >
        <ReceptionApplicationsTable items={data.recent} />
      </Card>
    </Space>
  );
}

export function IntakeListPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const navigate = useNavigate();
  const queryParams = useMemo(
    () => ({ search, status, page, pageSize }),
    [search, status, page, pageSize],
  );
  const query = useReceptionApplications(queryParams);
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title="Danh sách hồ sơ tiếp nhận"
        subtitle="Tìm kiếm, kiểm tra và chuyển hồ sơ sang thẩm định."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/reception/intakes/new')}
          >
            Tạo hồ sơ
          </Button>
        }
      />
      <Card variant="borderless">
        <Flex gap={12} wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Mã hồ sơ, tên hoặc số định danh"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            style={{ maxWidth: 360 }}
          />
          <Select
            allowClear
            placeholder="Trạng thái"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            style={{ minWidth: 220 }}
            options={[
              { value: 'SUBMITTED', label: 'Chờ tiếp nhận' },
              { value: 'SUPPLEMENT_REQUIRED', label: 'Chờ bổ sung' },
              { value: 'UNDER_REVIEW', label: 'Đã chuyển thẩm định' },
              { value: 'CANCELLED', label: 'Đã hủy' },
            ]}
          />
        </Flex>
      </Card>
      {query.isError ? (
        <ReceptionError error={query.error} retry={() => void query.refetch()} />
      ) : null}
      <Card variant="borderless">
        <ReceptionApplicationsTable
          items={query.data?.items ?? []}
          total={query.data?.total ?? 0}
          loading={query.isLoading}
          page={page}
          pageSize={pageSize}
          onPage={(nextPage, nextSize) => {
            setPage(nextPage);
            setPageSize(nextSize);
          }}
        />
      </Card>
    </Space>
  );
}

export function IntakeCreatePage() {
  const mutation = useCreateIntake();
  const navigate = useNavigate();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<IntakeForm>({
    resolver: zodResolver(intakeSchema),
    defaultValues: {
      citizenName: '',
      citizenId: '',
      phone: '',
      address: '',
      policyId: '',
      notes: '',
    },
  });
  const submit = handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: (created) => {
        message.success('Tạo hồ sơ tiếp nhận thành công.');
        navigate(`/reception/intakes/${created.id}`);
      },
    }),
  );
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title="Tạo hồ sơ tiếp nhận"
        subtitle="Nhập thông tin công dân và chính sách từ hồ sơ nộp tại bộ phận một cửa."
      />
      {mutation.isError ? <ReceptionError error={mutation.error} /> : null}
      <Card variant="borderless">
        <form onSubmit={submit} noValidate>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="Họ và tên" required>
                <Controller
                  control={control}
                  name="citizenName"
                  render={({ field }) => <Input {...field} autoComplete="name" />}
                />
                <FieldError message={errors.citizenName?.message} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Số định danh cá nhân" required>
                <Controller
                  control={control}
                  name="citizenId"
                  render={({ field }) => <Input {...field} inputMode="numeric" />}
                />
                <FieldError message={errors.citizenId?.message} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Số điện thoại" required>
                <Controller
                  control={control}
                  name="phone"
                  render={({ field }) => <Input {...field} inputMode="tel" autoComplete="tel" />}
                />
                <FieldError message={errors.phone?.message} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Chính sách" required>
                <Controller
                  control={control}
                  name="policyId"
                  render={({ field }) => (
                    <Select
                      {...field}
                      placeholder="Chọn chính sách"
                      options={[
                        { value: 'POL-NCC', label: 'Ưu đãi người có công' },
                        { value: 'POL-BTXH', label: 'Trợ giúp xã hội thường xuyên' },
                        { value: 'POL-KHAN-CAP', label: 'Hỗ trợ khó khăn đột xuất' },
                      ]}
                    />
                  )}
                />
                <FieldError message={errors.policyId?.message} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="Địa chỉ thường trú" required>
                <Controller
                  control={control}
                  name="address"
                  render={({ field }) => <Input {...field} autoComplete="street-address" />}
                />
                <FieldError message={errors.address?.message} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="Ghi chú tiếp nhận">
                <Controller
                  control={control}
                  name="notes"
                  render={({ field }) => (
                    <Input.TextArea {...field} rows={4} maxLength={1000} showCount />
                  )}
                />
              </Form.Item>
            </Col>
          </Row>
          <Flex justify="flex-end" gap={12} wrap>
            <Button onClick={() => navigate('/reception/intakes')}>Hủy</Button>
            <Button htmlType="submit" type="primary" loading={mutation.isPending}>
              Lưu hồ sơ
            </Button>
          </Flex>
        </form>
      </Card>
    </Space>
  );
}

export function IntakeDetailPage() {
  const id = useReceptionId();
  const query = useReceptionApplication(id);
  const navigate = useNavigate();
  if (query.isLoading) return <ReceptionLoading />;
  if (query.isError || !query.data)
    return <ReceptionError error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title={`Hồ sơ ${item.code}`}
        subtitle="Kiểm tra thông tin, tài liệu và lịch sử xử lý trước khi chuyển thẩm định."
        extra={<ReceptionStatus status={item.status} />}
      />
      <Card title="Thông tin hồ sơ" variant="borderless">
        <DetailGrid
          items={[
            { label: 'Công dân', value: item.citizenName },
            { label: 'Số định danh', value: item.citizenId },
            { label: 'Điện thoại', value: item.phone },
            { label: 'Chính sách', value: item.policyName },
            { label: 'Địa chỉ', value: item.address },
            { label: 'Kênh nộp', value: item.channel === 'IN_PERSON' ? 'Trực tiếp' : item.channel },
          ]}
        />
      </Card>
      <Card
        title={`Tài liệu (${item.documents.length})`}
        variant="borderless"
        extra={
          <Space>
            <Button
              icon={<UploadOutlined />}
              onClick={() => navigate(`/reception/intakes/${id}/documents`)}
            >
              Quản lý tài liệu
            </Button>
            <Button
              icon={<ScanOutlined />}
              onClick={() => navigate(`/reception/intakes/${id}/ocr`)}
            >
              OCR
            </Button>
          </Space>
        }
      >
        {item.documents.length ? (
          <Table<DocumentRecord>
            rowKey="id"
            pagination={false}
            dataSource={item.documents}
            columns={[
              { title: 'Tên tệp', dataIndex: 'name' },
              { title: 'Loại', dataIndex: 'type' },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (value) => <ReceptionStatus status={value} />,
              },
            ]}
          />
        ) : (
          <Empty description="Chưa có tài liệu." />
        )}
      </Card>
      <Card
        title="Thao tác tiếp nhận"
        variant="borderless"
        extra={
          <Button
            icon={<FilePdfOutlined />}
            onClick={() => navigate(`/reception/intakes/${id}/receipt`)}
          >
            Phiếu tiếp nhận
          </Button>
        }
      >
        <ReceptionActionPanel application={item} />
      </Card>
      <Card title="Lịch sử xử lý" variant="borderless">
        {item.history.length ? (
          <Timeline
            items={item.history.map((entry) => ({
              children: (
                <div>
                  <Typography.Text strong>{entry.action}</Typography.Text>
                  <br />
                  <Typography.Text type="secondary">
                    {entry.actorName} · {new Date(entry.timestamp).toLocaleString('vi-VN')}
                  </Typography.Text>
                  {entry.note ? <Typography.Paragraph>{entry.note}</Typography.Paragraph> : null}
                </div>
              ),
            }))}
          />
        ) : (
          <Empty description="Chưa có lịch sử xử lý." />
        )}
      </Card>
    </Space>
  );
}

export function DocumentsPage() {
  const id = useReceptionId();
  const query = useReceptionApplication(id);
  const upload = useDocumentUpload(id);
  const [file, setFile] = useState<File>();
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<UploadForm>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { description: '' },
  });
  if (query.isLoading) return <ReceptionLoading />;
  if (query.isError || !query.data)
    return <ReceptionError error={query.error} retry={() => void query.refetch()} />;
  const submit = handleSubmit((values) => {
    if (!file) return;
    upload.mutate(
      { file, description: values.description },
      {
        onSuccess: () => {
          message.success('Lưu thông tin thành công.');
          setFile(undefined);
          reset();
        },
      },
    );
  });
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle title="Quản lý tài liệu điện tử" subtitle={`Hồ sơ ${query.data.code}`} />
      {upload.isError ? <ReceptionError error={upload.error} /> : null}
      <Card title="Tải tài liệu hỗ trợ" variant="borderless">
        <form onSubmit={submit}>
          <Row gutter={16} align="bottom">
            <Col xs={24} md={10}>
              <Form.Item label="Chọn tệp" required>
                <Input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(event) => setFile(event.target.files?.[0])}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={10}>
              <Form.Item label="Mô tả tài liệu" required>
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => <Input {...field} />}
                />
                <FieldError message={errors.description?.message} />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item>
                <Button
                  block
                  htmlType="submit"
                  type="primary"
                  icon={<UploadOutlined />}
                  disabled={!file}
                  loading={upload.isPending}
                >
                  Tải lên
                </Button>
              </Form.Item>
            </Col>
          </Row>
        </form>
      </Card>
      <Card title="Danh sách tài liệu" variant="borderless">
        <Table<DocumentRecord>
          rowKey="id"
          dataSource={query.data.documents}
          locale={{ emptyText: <Empty description="Chưa có tài liệu." /> }}
          columns={[
            { title: 'Tên tệp', dataIndex: 'name' },
            { title: 'Mô tả/Loại', dataIndex: 'type' },
            {
              title: 'Ngày tải',
              dataIndex: 'uploadedAt',
              render: (value) => (value ? new Date(value).toLocaleString('vi-VN') : '—'),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (value) => <ReceptionStatus status={value} />,
            },
            { title: '', render: () => <Button type="link">Xem trước</Button> },
          ]}
        />
      </Card>
    </Space>
  );
}

export function OcrPage() {
  const id = useReceptionId();
  const application = useReceptionApplication(id);
  const ocr = useOcr(id);
  const confirm = useConfirmOcr(id);
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<OcrResult>();
  const start = () => {
    if (!file) return;
    ocr.mutate(file, { onSuccess: (data) => setResult(data) });
  };
  const updateField = (key: string, value: string) =>
    setResult((current) =>
      current ? { ...current, extracted: { ...current.extracted, [key]: value } } : current,
    );
  if (application.isLoading) return <ReceptionLoading />;
  if (application.isError || !application.data)
    return <ReceptionError error={application.error} retry={() => void application.refetch()} />;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title="OCR tài liệu"
        subtitle={`Hồ sơ ${application.data.code} — dữ liệu OCR phải được cán bộ kiểm tra trước khi lưu.`}
      />
      {ocr.isError || confirm.isError ? (
        <ReceptionError error={ocr.error ?? confirm.error} />
      ) : null}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Tài liệu nguồn" variant="borderless">
            <Space direction="vertical" style={{ width: '100%' }} size={16}>
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(event) => {
                  setFile(event.target.files?.[0]);
                  setResult(undefined);
                }}
              />
              {file ? (
                <Alert
                  type="info"
                  showIcon
                  title={file.name}
                  description={`${Math.ceil(file.size / 1024)} KB`}
                />
              ) : (
                <Empty
                  image={<InboxOutlined style={{ fontSize: 42 }} />}
                  description="Chọn ảnh hoặc PDF để OCR."
                />
              )}
              <Button
                block
                type="primary"
                icon={<ScanOutlined />}
                disabled={!file}
                loading={ocr.isPending}
                onClick={start}
              >
                Bắt đầu OCR
              </Button>
              {ocr.isPending ? (
                <>
                  <Typography.Text>Hệ thống đang thực hiện OCR tài liệu.</Typography.Text>
                  <Progress percent={65} status="active" />
                </>
              ) : null}
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card
            title="Thông tin trích xuất"
            variant="borderless"
            extra={
              result?.confidence !== undefined ? (
                <Typography.Text type="secondary">
                  Độ tin cậy {Math.round(result.confidence * (result.confidence <= 1 ? 100 : 1))}%
                </Typography.Text>
              ) : undefined
            }
          >
            {!result ? (
              <Empty description="Kết quả OCR sẽ hiển thị tại đây." />
            ) : (
              <Space direction="vertical" style={{ width: '100%' }} size={14}>
                <Alert
                  type={result.status === 'FAILED' ? 'error' : 'warning'}
                  showIcon
                  title={
                    result.status === 'FAILED'
                      ? 'Không thể OCR tài liệu. Vui lòng thử lại hoặc nhập thủ công.'
                      : 'OCR tài liệu hoàn tất. Vui lòng kiểm tra lại thông tin trích xuất.'
                  }
                />
                {Object.entries(result.extracted).length ? (
                  Object.entries(result.extracted).map(([key, value]) => (
                    <Form.Item key={key} label={key}>
                      <Input
                        value={value}
                        onChange={(event) => updateField(key, event.target.value)}
                      />
                    </Form.Item>
                  ))
                ) : (
                  <Form.Item label="Nội dung nhập thủ công">
                    <Input.TextArea
                      rows={6}
                      onChange={(event) => updateField('Nội dung', event.target.value)}
                    />
                  </Form.Item>
                )}
                <Flex justify="flex-end" gap={12}>
                  <Button onClick={start} loading={ocr.isPending}>
                    Quét lại
                  </Button>
                  <Button
                    type="primary"
                    loading={confirm.isPending}
                    onClick={() =>
                      confirm.mutate(result, {
                        onSuccess: () => message.success('Lưu thông tin thành công.'),
                      })
                    }
                  >
                    Xác nhận kết quả
                  </Button>
                </Flex>
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </Space>
  );
}

export function ReceiptPage() {
  const id = useReceptionId();
  const query = useReceptionApplication(id);
  const transition = useReceptionTransition(id);
  if (query.isLoading) return <ReceptionLoading />;
  if (query.isError || !query.data)
    return <ReceptionError error={query.error} retry={() => void query.refetch()} />;
  const item = query.data;
  const generate = () =>
    transition.mutate(
      { action: 'EXPORT_RECEIPT' },
      {
        onSuccess: () => {
          message.success('Xuất phiếu tiếp nhận thành công.');
          window.print();
        },
      },
    );
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <ReceptionPageTitle
        title="Phiếu tiếp nhận hồ sơ"
        subtitle="Kiểm tra nội dung trước khi in hoặc xuất PDF."
        extra={
          <Space>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
              In
            </Button>
            <Button
              type="primary"
              icon={<FilePdfOutlined />}
              loading={transition.isPending}
              onClick={generate}
            >
              Xuất PDF
            </Button>
          </Space>
        }
      />
      {transition.isError ? <ReceptionError error={transition.error} /> : null}
      <Card variant="borderless" style={{ maxWidth: 850, margin: '0 auto', width: '100%' }}>
        <Flex vertical align="center">
          <Typography.Text strong>ỦY BAN NHÂN DÂN CẤP XÃ</Typography.Text>
          <Typography.Title level={3}>PHIẾU TIẾP NHẬN HỒ SƠ</Typography.Title>
          <Typography.Text>
            Mã hồ sơ: <strong>{item.code}</strong>
          </Typography.Text>
        </Flex>
        <Descriptions
          column={1}
          bordered
          size="small"
          style={{ marginTop: 24 }}
          items={[
            { key: 'name', label: 'Người nộp hồ sơ', children: item.citizenName },
            { key: 'id', label: 'Số định danh', children: item.citizenId || '—' },
            { key: 'policy', label: 'Thủ tục/chính sách', children: item.policyName },
            {
              key: 'date',
              label: 'Ngày tiếp nhận',
              children: new Date(item.submittedAt).toLocaleString('vi-VN'),
            },
            {
              key: 'docs',
              label: 'Tài liệu đã nhận',
              children: item.documents.length
                ? item.documents.map((doc) => doc.name).join('; ')
                : 'Chưa ghi nhận tài liệu',
            },
          ]}
        />
        <Steps
          style={{ marginTop: 28 }}
          current={1}
          items={[
            { title: 'Tiếp nhận' },
            { title: 'Số hóa/kiểm tra' },
            { title: 'Chuyển thẩm định' },
          ]}
        />
        <Flex justify="space-between" style={{ marginTop: 48 }}>
          <Typography.Text>Người nộp hồ sơ</Typography.Text>
          <Typography.Text>Cán bộ tiếp nhận</Typography.Text>
        </Flex>
      </Card>
    </Space>
  );
}
