import { zodResolver } from '@hookform/resolvers/zod';
import { ReloadOutlined, SaveOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  Collapse,
  Flex,
  Form,
  InputNumber,
  Row,
  Select,
  Space,
  Steps,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import {
  PERMISSIONS,
  SYSTEM_ROLES,
  type Permission,
  type SystemRole,
} from '../../shared/types/domain';
import { administrationApi, type RoleSummary, type WorkflowConfiguration } from './api';
import { permissionGroup, permissionLabel, roleLabels } from './labels';

export function RolesPage() {
  const query = useQuery({
    queryKey: ['administration', 'roles'],
    queryFn: administrationApi.roles,
  });

  return (
    <>
      <PageTitle
        title="Quản lý vai trò"
        subtitle="Mỗi vai trò đại diện cho một người, hàng đợi và thẩm quyền riêng trong quy trình."
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Làm mới
          </Button>
        }
      />
      <Alert
        showIcon
        type="info"
        title="Nhóm tác nhân không phải là vai trò đăng nhập"
        description="Ba vai trò Cán bộ thẩm định, Trưởng phòng và Lãnh đạo xã được tách độc lập; không tồn tại tài khoản “Xử lý & phê duyệt” có toàn bộ quyền."
        style={{ marginBottom: 16 }}
      />
      <SurfaceCard>
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError onRetry={() => void query.refetch()} />
        ) : (
          <Table<RoleSummary>
            rowKey="role"
            dataSource={query.data}
            pagination={false}
            scroll={{ x: 760 }}
            columns={[
              {
                title: 'Vai trò hệ thống',
                dataIndex: 'role',
                render: (role: SystemRole) => (
                  <Typography.Text strong>{roleLabels[role]}</Typography.Text>
                ),
              },
              {
                title: 'Mã vai trò',
                dataIndex: 'role',
                render: (role: SystemRole) => <Typography.Text code>{role}</Typography.Text>,
              },
              { title: 'Số người dùng', dataIndex: 'userCount', align: 'right' },
              {
                title: 'Số quyền',
                dataIndex: 'permissions',
                align: 'right',
                render: (permissions: Permission[]) => (
                  <Tag color="blue">{permissions.length} quyền</Tag>
                ),
              },
            ]}
          />
        )}
      </SurfaceCard>
    </>
  );
}

export function PermissionsPage() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<SystemRole>('CITIZEN');
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>([]);
  const rolesQuery = useQuery({
    queryKey: ['administration', 'roles'],
    queryFn: administrationApi.roles,
  });
  const activeRole = rolesQuery.data?.find((item) => item.role === selectedRole);

  useEffect(() => {
    if (activeRole) setSelectedPermissions([...activeRole.permissions]);
  }, [activeRole]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, Permission[]>();
    PERMISSIONS.forEach((permission) => {
      const group = permissionGroup(permission);
      groups.set(group, [...(groups.get(group) ?? []), permission]);
    });
    return [...groups.entries()];
  }, []);

  const mutation = useMutation({
    mutationFn: () => administrationApi.updateRolePermissions(selectedRole, selectedPermissions),
    onSuccess: () => {
      queryClient.setQueryData<RoleSummary[]>(['administration', 'roles'], (current) =>
        current?.map((item) =>
          item.role === selectedRole ? { ...item, permissions: [...selectedPermissions] } : item,
        ),
      );
      message.success('Cập nhật phân quyền thành công.');
    },
    onError: () => message.error('Không thể cập nhật phân quyền.'),
  });

  if (rolesQuery.isLoading) return <PageLoading />;
  if (rolesQuery.isError) return <PageError onRetry={() => void rolesQuery.refetch()} />;

  return (
    <>
      <PageTitle
        title="Quản lý phân quyền"
        subtitle="Quyền được áp dụng đồng thời tại điều hướng, route, bề mặt hành động và Mock API."
        extra={
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Lưu phân quyền
          </Button>
        }
      />
      <SurfaceCard>
        <Flex align="center" justify="space-between" gap={16} wrap style={{ marginBottom: 16 }}>
          <Space direction="vertical" size={4}>
            <Typography.Text strong>Vai trò cần cấu hình</Typography.Text>
            <Select<SystemRole>
              aria-label="Chọn vai trò cần cấu hình"
              value={selectedRole}
              options={SYSTEM_ROLES.map((role) => ({ value: role, label: roleLabels[role] }))}
              onChange={setSelectedRole}
              style={{ minWidth: 280 }}
            />
          </Space>
          <Tag icon={<SafetyCertificateOutlined />} color="blue">
            Đã chọn {selectedPermissions.length}/{PERMISSIONS.length} quyền
          </Tag>
        </Flex>
        <Collapse
          defaultActiveKey={['Hồ sơ', 'Quản trị hệ thống']}
          items={groupedPermissions.map(([group, permissions]) => ({
            key: group,
            label: `${group} (${permissions.filter((permission) => selectedPermissions.includes(permission)).length}/${permissions.length})`,
            children: (
              <Row gutter={[12, 12]}>
                {permissions.map((permission) => (
                  <Col xs={24} md={12} xl={8} key={permission}>
                    <Checkbox
                      checked={selectedPermissions.includes(permission)}
                      onChange={(event) =>
                        setSelectedPermissions((current) =>
                          event.target.checked
                            ? [...current, permission]
                            : current.filter((item) => item !== permission),
                        )
                      }
                    >
                      <Space direction="vertical" size={0}>
                        <Typography.Text>{permissionLabel(permission)}</Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {permission}
                        </Typography.Text>
                      </Space>
                    </Checkbox>
                  </Col>
                ))}
              </Row>
            ),
          }))}
        />
      </SurfaceCard>
    </>
  );
}

const workflowSchema = z.object({
  intakeSlaDays: z.number().int().min(1, 'Tối thiểu 1 ngày.').max(30, 'Tối đa 30 ngày.'),
  appraisalSlaDays: z.number().int().min(1, 'Tối thiểu 1 ngày.').max(60, 'Tối đa 60 ngày.'),
  headReviewSlaDays: z.number().int().min(1, 'Tối thiểu 1 ngày.').max(30, 'Tối đa 30 ngày.'),
  finalApprovalSlaDays: z.number().int().min(1, 'Tối thiểu 1 ngày.').max(30, 'Tối đa 30 ngày.'),
  requireDigitalSignature: z.boolean(),
  autoPublishAfterIssue: z.boolean(),
});

const defaultWorkflow: WorkflowConfiguration = {
  intakeSlaDays: 2,
  appraisalSlaDays: 5,
  headReviewSlaDays: 3,
  finalApprovalSlaDays: 3,
  requireDigitalSignature: true,
  autoPublishAfterIssue: false,
};

export function WorkflowsPage() {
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
    formState: { errors },
  } = useForm<WorkflowConfiguration>({
    resolver: zodResolver(workflowSchema),
    defaultValues: defaultWorkflow,
  });

  useEffect(() => {
    if (query.data) reset(query.data.workflow ?? defaultWorkflow);
  }, [query.data, reset]);

  const mutation = useMutation({
    mutationFn: (workflow: WorkflowConfiguration) =>
      administrationApi.updateConfiguration({ workflow }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['administration', 'configuration'] });
      message.success('Lưu cấu hình quy trình thành công.');
    },
    onError: () => message.error('Không thể lưu cấu hình quy trình.'),
  });

  if (query.isLoading) return <PageLoading />;
  if (query.isError) return <PageError onRetry={() => void query.refetch()} />;

  return (
    <>
      <PageTitle
        title="Cấu hình quy trình xử lý"
        subtitle="Giữ nguyên trạng thái công khai và quản lý hàng đợi nội bộ bằng giai đoạn xử lý riêng."
      />
      <SurfaceCard title="Luồng xử lý chuẩn">
        <Steps
          responsive
          items={[
            { title: 'Tiếp nhận', description: 'Số hóa, OCR, kiểm tra hồ sơ' },
            { title: 'Thẩm định', description: 'Điều kiện và mức hưởng' },
            { title: 'Trưởng phòng', description: 'Rà soát kết quả thẩm định' },
            { title: 'Lãnh đạo xã', description: 'Quyết định cuối và ký số' },
            { title: 'Văn thư', description: 'Ban hành, công bố, lưu trữ' },
          ]}
        />
      </SurfaceCard>
      <SurfaceCard title="Tham số vận hành" className="admin-detail-section">
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
          <Row gutter={16}>
            {(
              [
                ['intakeSlaDays', 'Thời hạn tiếp nhận (ngày)'],
                ['appraisalSlaDays', 'Thời hạn thẩm định (ngày)'],
                ['headReviewSlaDays', 'Thời hạn Trưởng phòng (ngày)'],
                ['finalApprovalSlaDays', 'Thời hạn phê duyệt cuối (ngày)'],
              ] as const
            ).map(([name, label]) => (
              <Col xs={24} md={12} key={name}>
                <Controller
                  name={name}
                  control={control}
                  render={({ field }) => (
                    <Form.Item
                      label={label}
                      required
                      validateStatus={errors[name] ? 'error' : ''}
                      help={errors[name]?.message}
                    >
                      <InputNumber
                        {...field}
                        min={1}
                        max={60}
                        onChange={(value) => field.onChange(value ?? 1)}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  )}
                />
              </Col>
            ))}
          </Row>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Controller
                name="requireDigitalSignature"
                control={control}
                render={({ field }) => (
                  <Card size="small">
                    <Flex justify="space-between" align="center" gap={12}>
                      <div>
                        <Typography.Text strong>Yêu cầu ký số quyết định</Typography.Text>
                        <br />
                        <Typography.Text type="secondary">
                          Không cho phép chuyển sang ban hành khi chưa ký.
                        </Typography.Text>
                      </div>
                      <Switch
                        checked={field.value}
                        onChange={field.onChange}
                        aria-label="Yêu cầu ký số quyết định"
                      />
                    </Flex>
                  </Card>
                )}
              />
            </Col>
            <Col xs={24} md={12}>
              <Controller
                name="autoPublishAfterIssue"
                control={control}
                render={({ field }) => (
                  <Card size="small">
                    <Flex justify="space-between" align="center" gap={12}>
                      <div>
                        <Typography.Text strong>Tự động công bố sau ban hành</Typography.Text>
                        <br />
                        <Typography.Text type="secondary">
                          Mặc định tắt để văn thư xác nhận thủ công.
                        </Typography.Text>
                      </div>
                      <Switch
                        checked={field.value}
                        onChange={field.onChange}
                        aria-label="Tự động công bố sau ban hành"
                      />
                    </Flex>
                  </Card>
                )}
              />
            </Col>
          </Row>
          <Flex justify="flex-end" style={{ marginTop: 20 }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={mutation.isPending}
            >
              Lưu cấu hình quy trình
            </Button>
          </Flex>
        </form>
      </SurfaceCard>
    </>
  );
}
