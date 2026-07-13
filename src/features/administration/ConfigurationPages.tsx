import { zodResolver } from '@hookform/resolvers/zod';
import { ApiOutlined, CheckCircleOutlined, SaveOutlined, SettingOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import type { ServiceConfiguration, SystemConfiguration } from '../../shared/types/domain';
import { administrationApi } from './api';

const configurationSchema = z.object({
  passwordMinLength: z
    .number()
    .int()
    .min(8, 'Mật khẩu phải có ít nhất 8 ký tự.')
    .max(64, 'Tối đa 64 ký tự.'),
  maxLoginAttempts: z.number().int().min(3, 'Tối thiểu 3 lần.').max(10, 'Tối đa 10 lần.'),
  verificationCodeMinutes: z.number().int().min(1, 'Tối thiểu 1 phút.').max(30, 'Tối đa 30 phút.'),
  maximumUploadSizeMb: z.number().int().min(1, 'Tối thiểu 1 MB.').max(50, 'Tối đa 50 MB.'),
  allowedUploadTypesText: z.string().trim().min(1, 'Vui lòng nhập ít nhất một định dạng tệp.'),
  backupSchedule: z.enum(['MANUAL', 'DAILY', 'WEEKLY']),
});

type ConfigurationValues = z.infer<typeof configurationSchema>;

export function SystemConfigurationPage() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['administration', 'configuration'],
    queryFn: administrationApi.configuration,
  });
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ConfigurationValues>({
    resolver: zodResolver(configurationSchema),
    defaultValues: {
      passwordMinLength: 8,
      maxLoginAttempts: 5,
      verificationCodeMinutes: 5,
      maximumUploadSizeMb: 10,
      allowedUploadTypesText: 'application/pdf, image/jpeg, image/png',
      backupSchedule: 'WEEKLY',
    },
  });

  useEffect(() => {
    if (!query.data) return;
    reset({
      passwordMinLength: query.data.passwordMinLength,
      maxLoginAttempts: query.data.maxLoginAttempts,
      verificationCodeMinutes: query.data.verificationCodeMinutes,
      maximumUploadSizeMb: query.data.maximumUploadSizeMb,
      allowedUploadTypesText: query.data.allowedUploadTypes.join(', '),
      backupSchedule: query.data.backupSchedule,
    });
  }, [query.data, reset]);

  const mutation = useMutation({
    mutationFn: (values: ConfigurationValues) => {
      const payload: Partial<SystemConfiguration> = {
        passwordMinLength: values.passwordMinLength,
        maxLoginAttempts: values.maxLoginAttempts,
        verificationCodeMinutes: values.verificationCodeMinutes,
        maximumUploadSizeMb: values.maximumUploadSizeMb,
        allowedUploadTypes: values.allowedUploadTypesText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        backupSchedule: values.backupSchedule,
      };
      return administrationApi.updateConfiguration(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['administration', 'configuration'] });
      message.success('Cập nhật cấu hình hệ thống thành công.');
    },
    onError: () => message.error('Không thể cập nhật cấu hình hệ thống.'),
  });

  if (query.isLoading) return <PageLoading />;
  if (query.isError) return <PageError onRetry={() => void query.refetch()} />;

  const submit = handleSubmit((values) => mutation.mutate(values));
  return (
    <>
      <PageTitle
        title="Cấu hình hệ thống"
        subtitle="Thiết lập chính sách bảo mật, giới hạn tệp và lịch sao lưu cho môi trường mô phỏng."
      />
      <Alert
        showIcon
        type="warning"
        title="Không lưu bí mật ở phía trình duyệt"
        description="Màn hình chỉ hiển thị nhãn cấu hình và thông tin định danh đã che; khóa bí mật thật phải được quản lý tại máy chủ."
        style={{ marginBottom: 16 }}
      />
      <SurfaceCard>
        <form onSubmit={submit} noValidate>
          <Typography.Title level={4}>Bảo mật tài khoản</Typography.Title>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Controller
                name="passwordMinLength"
                control={control}
                render={({ field }) => (
                  <Form.Item
                    label="Độ dài mật khẩu tối thiểu"
                    required
                    validateStatus={errors.passwordMinLength ? 'error' : ''}
                    help={errors.passwordMinLength?.message}
                  >
                    <InputNumber
                      {...field}
                      min={8}
                      max={64}
                      onChange={(value) => field.onChange(value ?? 8)}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                )}
              />
            </Col>
            <Col xs={24} md={12}>
              <Controller
                name="maxLoginAttempts"
                control={control}
                render={({ field }) => (
                  <Form.Item
                    label="Số lần đăng nhập sai tối đa"
                    required
                    validateStatus={errors.maxLoginAttempts ? 'error' : ''}
                    help={errors.maxLoginAttempts?.message}
                  >
                    <InputNumber
                      {...field}
                      min={3}
                      max={10}
                      onChange={(value) => field.onChange(value ?? 3)}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                )}
              />
            </Col>
            <Col xs={24} md={12}>
              <Controller
                name="verificationCodeMinutes"
                control={control}
                render={({ field }) => (
                  <Form.Item
                    label="Hiệu lực mã xác minh (phút)"
                    required
                    validateStatus={errors.verificationCodeMinutes ? 'error' : ''}
                    help={errors.verificationCodeMinutes?.message}
                  >
                    <InputNumber
                      {...field}
                      min={1}
                      max={30}
                      onChange={(value) => field.onChange(value ?? 1)}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                )}
              />
            </Col>
          </Row>
          <Typography.Title level={4}>Tệp và sao lưu</Typography.Title>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Controller
                name="maximumUploadSizeMb"
                control={control}
                render={({ field }) => (
                  <Form.Item
                    label="Dung lượng tải lên tối đa (MB)"
                    required
                    validateStatus={errors.maximumUploadSizeMb ? 'error' : ''}
                    help={errors.maximumUploadSizeMb?.message}
                  >
                    <InputNumber
                      {...field}
                      min={1}
                      max={50}
                      onChange={(value) => field.onChange(value ?? 1)}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                )}
              />
            </Col>
            <Col xs={24} md={12}>
              <Controller
                name="backupSchedule"
                control={control}
                render={({ field }) => (
                  <Form.Item label="Lịch sao lưu" required>
                    <Select
                      {...field}
                      options={[
                        { value: 'MANUAL', label: 'Thủ công' },
                        { value: 'DAILY', label: 'Hằng ngày' },
                        { value: 'WEEKLY', label: 'Hằng tuần' },
                      ]}
                    />
                  </Form.Item>
                )}
              />
            </Col>
            <Col xs={24}>
              <Controller
                name="allowedUploadTypesText"
                control={control}
                render={({ field }) => (
                  <Form.Item
                    label="Định dạng tệp được phép"
                    required
                    validateStatus={errors.allowedUploadTypesText ? 'error' : ''}
                    help={
                      errors.allowedUploadTypesText?.message ??
                      'Phân tách các MIME type bằng dấu phẩy.'
                    }
                  >
                    <Input {...field} placeholder="application/pdf, image/jpeg, image/png" />
                  </Form.Item>
                )}
              />
            </Col>
          </Row>
          <Flex justify="flex-end">
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={mutation.isPending}
              disabled={!isDirty}
            >
              Lưu cấu hình
            </Button>
          </Flex>
        </form>
      </SurfaceCard>
    </>
  );
}

const integrationSchema = z.object({
  provider: z.string().trim().min(2, 'Vui lòng nhập tên nhà cung cấp.'),
  endpointLabel: z.string().trim().min(2, 'Vui lòng nhập nhãn điểm kết nối.'),
  enabled: z.boolean(),
});

type IntegrationValues = z.infer<typeof integrationSchema>;
type ServiceKey = 'email' | 'sms' | 'ocr';

const serviceLabels: Record<ServiceKey, { name: string; description: string }> = {
  email: { name: 'Dịch vụ Email', description: 'Gửi thông báo hồ sơ qua thư điện tử mô phỏng.' },
  sms: { name: 'Dịch vụ SMS', description: 'Gửi tin nhắn trạng thái qua cổng SMS mô phỏng.' },
  ocr: { name: 'Dịch vụ OCR', description: 'Trích xuất dữ liệu từ tài liệu số hóa.' },
};

function IntegrationEditModal({
  service,
  configuration,
  open,
  loading,
  onClose,
  onSubmit,
}: {
  service: ServiceKey;
  configuration: ServiceConfiguration;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (values: IntegrationValues) => void;
}) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IntegrationValues>({
    resolver: zodResolver(integrationSchema),
    defaultValues: {
      provider: configuration.provider,
      endpointLabel: configuration.endpointLabel,
      enabled: configuration.enabled,
    },
  });
  useEffect(() => {
    if (open)
      reset({
        provider: configuration.provider,
        endpointLabel: configuration.endpointLabel,
        enabled: configuration.enabled,
      });
  }, [configuration, open, reset]);

  const submit = handleSubmit(onSubmit);
  return (
    <Modal
      open={open}
      title={`Cấu hình ${serviceLabels[service].name}`}
      okText="Lưu cấu hình"
      cancelText="Hủy"
      confirmLoading={loading}
      onCancel={onClose}
      onOk={() => void submit()}
      destroyOnHidden
    >
      <form onSubmit={submit} noValidate>
        <Controller
          name="provider"
          control={control}
          render={({ field }) => (
            <Form.Item
              label="Nhà cung cấp"
              required
              validateStatus={errors.provider ? 'error' : ''}
              help={errors.provider?.message}
            >
              <Input {...field} />
            </Form.Item>
          )}
        />
        <Controller
          name="endpointLabel"
          control={control}
          render={({ field }) => (
            <Form.Item
              label="Nhãn điểm kết nối"
              required
              validateStatus={errors.endpointLabel ? 'error' : ''}
              help={errors.endpointLabel?.message}
            >
              <Input {...field} />
            </Form.Item>
          )}
        />
        <Controller
          name="enabled"
          control={control}
          render={({ field }) => (
            <Form.Item label="Kích hoạt dịch vụ">
              <Switch checked={field.value} onChange={field.onChange} />
            </Form.Item>
          )}
        />
      </form>
    </Modal>
  );
}

export function IntegrationsPage() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [editingService, setEditingService] = useState<ServiceKey | null>(null);
  const [testingService, setTestingService] = useState<ServiceKey | null>(null);
  const query = useQuery({
    queryKey: ['administration', 'configuration'],
    queryFn: administrationApi.configuration,
  });
  const updateMutation = useMutation({
    mutationFn: ({ service, values }: { service: ServiceKey; values: IntegrationValues }) => {
      const current = query.data?.[service];
      if (!current) throw new Error('MISSING_CONFIGURATION');
      return administrationApi.updateConfiguration({ [service]: { ...current, ...values } });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['administration', 'configuration'] });
      message.success('Cập nhật cấu hình dịch vụ thành công.');
      setEditingService(null);
    },
    onError: () => message.error('Không thể cập nhật cấu hình dịch vụ.'),
  });
  const testMutation = useMutation({
    mutationFn: administrationApi.testIntegration,
    onMutate: setTestingService,
    onSuccess: (_, service) =>
      message.success(`Kết nối ${serviceLabels[service].name} hoạt động bình thường.`),
    onError: () =>
      message.error('Kiểm tra kết nối thất bại. Hãy kiểm tra trạng thái và cấu hình dịch vụ.'),
    onSettled: () => setTestingService(null),
  });

  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;

  return (
    <>
      <PageTitle
        title="Cấu hình dịch vụ tích hợp"
        subtitle="Quản lý các giao diện dịch vụ mô phỏng cho Email, SMS và OCR mà không lưu thông tin bí mật ở mã nguồn."
      />
      <Row gutter={[16, 16]}>
        {(['email', 'sms', 'ocr'] as const).map((service) => {
          const configuration = query.data[service];
          const healthy = configuration.health === 'HEALTHY';
          return (
            <Col xs={24} xl={8} key={service}>
              <Card
                className="surface-card"
                title={
                  <Space>
                    <ApiOutlined />
                    {serviceLabels[service].name}
                  </Space>
                }
                extra={
                  <Tag
                    color={healthy ? 'green' : configuration.health === 'DEGRADED' ? 'gold' : 'red'}
                  >
                    {healthy
                      ? 'Sẵn sàng'
                      : configuration.health === 'DEGRADED'
                        ? 'Suy giảm'
                        : 'Không khả dụng'}
                  </Tag>
                }
              >
                <Typography.Paragraph type="secondary">
                  {serviceLabels[service].description}
                </Typography.Paragraph>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="Nhà cung cấp">
                    {configuration.provider}
                  </Descriptions.Item>
                  <Descriptions.Item label="Điểm kết nối">
                    {configuration.endpointLabel}
                  </Descriptions.Item>
                  <Descriptions.Item label="Thông tin xác thực">
                    {configuration.maskedCredential}
                  </Descriptions.Item>
                  <Descriptions.Item label="Trạng thái">
                    <Tag color={configuration.enabled ? 'green' : 'default'}>
                      {configuration.enabled ? 'Đã bật' : 'Đã tắt'}
                    </Tag>
                  </Descriptions.Item>
                </Descriptions>
                <Flex gap={8} wrap style={{ marginTop: 16 }}>
                  <Button
                    icon={<CheckCircleOutlined />}
                    loading={testMutation.isPending && testingService === service}
                    onClick={() => testMutation.mutate(service)}
                  >
                    Kiểm tra kết nối
                  </Button>
                  <Button icon={<SettingOutlined />} onClick={() => setEditingService(service)}>
                    Cấu hình
                  </Button>
                </Flex>
              </Card>
            </Col>
          );
        })}
      </Row>
      {editingService && (
        <IntegrationEditModal
          service={editingService}
          configuration={query.data[editingService]}
          open
          loading={updateMutation.isPending}
          onClose={() => setEditingService(null)}
          onSubmit={(values) => updateMutation.mutate({ service: editingService, values })}
        />
      )}
    </>
  );
}
