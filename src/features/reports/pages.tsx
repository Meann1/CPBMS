import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  App,
  Button,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../auth/AuthContext';
import type { Report, SystemRole } from '../../shared/types/domain';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, StatusTag, SurfaceCard } from '../../shared/components/PageElements';
import { reportsApi } from './api';
import { hasPermission } from '../../shared/permissions/authorization';

const reportTypeLabel = (value: string) =>
  ({
    APPLICATION: 'Xử lý hồ sơ',
    BENEFICIARY: 'Đối tượng hưởng',
    RESOURCE: 'Nguồn lực hỗ trợ',
    SUMMARY: 'Tổng hợp điều hành',
  })[value] ?? value;

const roleBase: Partial<Record<SystemRole, string>> = {
  RECEPTION_OFFICER: '/reception/reports',
  APPRAISAL_OFFICER: '/appraisal/reports',
  HEAD_OF_DIVISION: '/division-head/reports',
  COMMUNE_LEADER: '/commune-leader/reports',
  MANAGEMENT_OFFICER: '/management/reports',
};

const schema = z
  .object({
    title: z.string().min(5, 'Tiêu đề phải có ít nhất 5 ký tự.'),
    type: z.string().min(1, 'Vui lòng chọn loại báo cáo.'),
    periodFrom: z.string().min(1, 'Vui lòng chọn ngày bắt đầu.'),
    periodTo: z.string().min(1, 'Vui lòng chọn ngày kết thúc.'),
    notes: z.string().max(2000, 'Ghi chú không vượt quá 2.000 ký tự.'),
  })
  .refine((values) => values.periodFrom <= values.periodTo, {
    path: ['periodTo'],
    message: 'Ngày kết thúc phải sau ngày bắt đầu.',
  });

type FormValues = z.infer<typeof schema>;

function useReportBase() {
  const { user } = useAuth();
  return (user && roleBase[user.role]) || '/management/reports';
}

export function ReportsPage() {
  const base = useReportBase();
  const { user } = useAuth();
  const canCreate = Boolean(user && hasPermission(user, 'REPORT_CREATE'));
  const query = useQuery({ queryKey: ['reports'], queryFn: reportsApi.list });
  return (
    <>
      <PageTitle
        title="Báo cáo nghiệp vụ"
        subtitle="Lập, gửi và xuất báo cáo theo phạm vi công việc của vai trò hiện tại."
        extra={
          canCreate ? (
            <Link to={`${base}/new`}>
              <Button type="primary" icon={<PlusOutlined />}>
                Tạo báo cáo
              </Button>
            </Link>
          ) : undefined
        }
      />
      <SurfaceCard>
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError onRetry={() => void query.refetch()} />
        ) : !query.data?.length ? (
          <PageEmpty description="Chưa có báo cáo trong phạm vi của bạn." />
        ) : (
          <Table
            rowKey="id"
            dataSource={query.data}
            columns={[
              { title: 'Mã', dataIndex: 'code' },
              { title: 'Tiêu đề', dataIndex: 'title' },
              { title: 'Loại', dataIndex: 'type', responsive: ['md'], render: reportTypeLabel },
              {
                title: 'Kỳ báo cáo',
                render: (_, item) =>
                  `${dayjs(item.periodFrom).format('DD/MM/YYYY')} – ${dayjs(item.periodTo).format('DD/MM/YYYY')}`,
              },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (value: string) => <StatusTag status={value} />,
              },
              {
                title: 'Thao tác',
                render: (_, item) => (
                  <Link to={`${base}/${item.id}`}>
                    <Button type="link">Xem chi tiết</Button>
                  </Link>
                ),
              },
            ]}
          />
        )}
      </SurfaceCard>
    </>
  );
}

function ReportForm({
  initial,
  onSave,
  loading,
}: {
  initial?: Report;
  onSave: (values: FormValues, submit: boolean) => Promise<void>;
  loading: boolean;
}) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: initial?.title ?? '',
      type: initial?.type ?? '',
      periodFrom: initial?.periodFrom ?? '',
      periodTo: initial?.periodTo ?? '',
      notes: initial?.notes ?? '',
    },
  });
  const submit = (send: boolean) => handleSubmit((values) => onSave(values, send))();
  return (
    <SurfaceCard>
      <form noValidate>
        <Row gutter={16}>
          <Col xs={24} lg={16}>
            <Form.Item
              label="Tiêu đề báo cáo"
              required
              validateStatus={errors.title ? 'error' : ''}
              help={errors.title?.message}
            >
              <Controller
                name="title"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    placeholder="Ví dụ: Báo cáo tình hình thực hiện chính sách tháng 7"
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} lg={8}>
            <Form.Item
              label="Loại báo cáo"
              required
              validateStatus={errors.type ? 'error' : ''}
              help={errors.type?.message}
            >
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    options={[
                      { value: 'APPLICATION', label: 'Xử lý hồ sơ' },
                      { value: 'BENEFICIARY', label: 'Đối tượng hưởng' },
                      { value: 'RESOURCE', label: 'Nguồn lực hỗ trợ' },
                      { value: 'SUMMARY', label: 'Tổng hợp điều hành' },
                    ]}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Từ ngày"
              required
              validateStatus={errors.periodFrom ? 'error' : ''}
              help={errors.periodFrom?.message}
            >
              <Controller
                name="periodFrom"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                    value={field.value ? dayjs(field.value) : null}
                    onChange={(value) => field.onChange(value?.format('YYYY-MM-DD') ?? '')}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Đến ngày"
              required
              validateStatus={errors.periodTo ? 'error' : ''}
              help={errors.periodTo?.message}
            >
              <Controller
                name="periodTo"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                    value={field.value ? dayjs(field.value) : null}
                    onChange={(value) => field.onChange(value?.format('YYYY-MM-DD') ?? '')}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item
              label="Nhận xét và ghi chú"
              validateStatus={errors.notes ? 'error' : ''}
              help={errors.notes?.message}
            >
              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <Input.TextArea {...field} rows={6} showCount maxLength={2000} />
                )}
              />
            </Form.Item>
          </Col>
        </Row>
        <Space>
          <Button type="primary" loading={loading} onClick={() => void submit(false)}>
            Lưu bản nháp
          </Button>
          <Button icon={<SendOutlined />} loading={loading} onClick={() => void submit(true)}>
            Lưu và gửi báo cáo
          </Button>
        </Space>
      </form>
    </SurfaceCard>
  );
}

export function ReportCreatePage() {
  const base = useReportBase();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const mutation = useMutation({
    mutationFn: ({ values, submit }: { values: FormValues; submit: boolean }) =>
      reportsApi.create({ ...values, submit }),
  });
  return (
    <>
      <PageTitle
        back
        title="Tạo báo cáo"
        subtitle="Báo cáo có thể lưu nháp để tiếp tục chỉnh sửa hoặc gửi ngay."
      />
      <ReportForm
        loading={mutation.isPending}
        onSave={async (values, submit) => {
          const report = await mutation.mutateAsync({ values, submit });
          message.success(submit ? 'Đã gửi báo cáo.' : 'Đã lưu bản nháp báo cáo.');
          navigate(`${base}/${report.id}`);
        }}
      />
    </>
  );
}

export function ReportDetailPage() {
  const { reportId = '' } = useParams();
  const base = useReportBase();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['report', reportId],
    queryFn: () => reportsApi.detail(reportId),
  });
  const update = useMutation({
    mutationFn: ({ values, submit }: { values: FormValues; submit: boolean }) =>
      reportsApi.update(reportId, { ...values, submit }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['report', reportId] }),
        client.invalidateQueries({ queryKey: ['reports'] }),
      ]);
    },
  });
  const remove = useMutation({
    mutationFn: () => reportsApi.remove(reportId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['reports'] });
      navigate(base);
    },
  });
  const exportMutation = useMutation({
    mutationFn: () => reportsApi.export(reportId),
    onSuccess: (file) => message.success(`Đã tạo tệp ${file.fileName}.`),
  });
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;
  const report = query.data;
  const canUpdate = Boolean(user && hasPermission(user, 'REPORT_UPDATE_DRAFT'));
  const canDelete = Boolean(user && hasPermission(user, 'REPORT_DELETE_DRAFT'));
  const canExport = Boolean(user && hasPermission(user, 'REPORT_EXPORT'));
  return (
    <>
      <PageTitle
        back
        title={report.title}
        subtitle={report.code}
        extra={
          <Space>
            {canExport && (
              <Button
                icon={<DownloadOutlined />}
                loading={exportMutation.isPending}
                onClick={() => exportMutation.mutate()}
              >
                Xuất Excel
              </Button>
            )}
            {canDelete && report.status === 'DRAFT' && (
              <Button
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  Modal.confirm({
                    title: 'Xóa bản nháp?',
                    content: 'Thao tác này không thể hoàn tác.',
                    okText: 'Xóa',
                    cancelText: 'Hủy',
                    okButtonProps: { danger: true },
                    onOk: () => remove.mutateAsync(),
                  })
                }
              >
                Xóa bản nháp
              </Button>
            )}
          </Space>
        }
      />
      {report.status === 'DRAFT' && canUpdate ? (
        <>
          <Typography.Title level={4}>
            <EditOutlined /> Chỉnh sửa bản nháp
          </Typography.Title>
          <ReportForm
            initial={report}
            loading={update.isPending}
            onSave={async (values, submit) => {
              await update.mutateAsync({ values, submit });
              message.success(submit ? 'Đã gửi báo cáo.' : 'Đã cập nhật bản nháp.');
            }}
          />
        </>
      ) : (
        <SurfaceCard title="Thông tin báo cáo">
          <Descriptions bordered column={{ xs: 1, md: 2 }}>
            <Descriptions.Item label="Trạng thái">
              <StatusTag status={report.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Loại báo cáo">
              {reportTypeLabel(report.type)}
            </Descriptions.Item>
            <Descriptions.Item label="Kỳ báo cáo">
              {dayjs(report.periodFrom).format('DD/MM/YYYY')} –{' '}
              {dayjs(report.periodTo).format('DD/MM/YYYY')}
            </Descriptions.Item>
            <Descriptions.Item label="Ngày gửi">
              {report.submittedAt ? dayjs(report.submittedAt).format('DD/MM/YYYY HH:mm') : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Nhận xét" span={2}>
              {report.notes || 'Không có ghi chú.'}
            </Descriptions.Item>
          </Descriptions>
        </SurfaceCard>
      )}
    </>
  );
}
