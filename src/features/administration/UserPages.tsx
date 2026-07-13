import { zodResolver } from '@hookform/resolvers/zod';
import { EyeOutlined, PlusOutlined, StopOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  App,
  Button,
  Descriptions,
  Flex,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { SYSTEM_ROLES, type SystemRole, type User } from '../../shared/types/domain';
import { administrationApi } from './api';
import { formatDateTime, roleLabels, userStatusLabels } from './labels';

const userSchema = z.object({
  username: z
    .string()
    .trim()
    .min(4, 'Tên đăng nhập phải có ít nhất 4 ký tự.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.',
    ),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.'),
  email: z.email('Địa chỉ email không hợp lệ.'),
  phone: z.string().regex(/^0\d{9}$/, 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.'),
  role: z.enum(SYSTEM_ROLES, { message: 'Vui lòng chọn vai trò.' }),
  title: z.string().trim().min(2, 'Vui lòng nhập chức danh.'),
  administrativeArea: z.string().trim().min(2, 'Vui lòng nhập địa bàn phụ trách.'),
});

const updateUserSchema = userSchema.pick({ fullName: true, role: true });
type CreateUserValues = z.infer<typeof userSchema>;
type UpdateUserValues = z.infer<typeof updateUserSchema>;

const roleOptions = SYSTEM_ROLES.map((role) => ({ value: role, label: roleLabels[role] }));

function UserFormFields({
  control,
  errors,
  mode,
}: {
  control: ReturnType<typeof useForm<CreateUserValues>>['control'];
  errors: ReturnType<typeof useForm<CreateUserValues>>['formState']['errors'];
  mode: 'create';
}) {
  void mode;
  return (
    <>
      <Controller
        name="username"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Tên đăng nhập"
            required
            validateStatus={errors.username ? 'error' : ''}
            help={errors.username?.message}
          >
            <Input {...field} autoComplete="off" placeholder="Ví dụ: canbo.minhtan" />
          </Form.Item>
        )}
      />
      <Controller
        name="fullName"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Họ và tên"
            required
            validateStatus={errors.fullName ? 'error' : ''}
            help={errors.fullName?.message}
          >
            <Input {...field} autoComplete="name" />
          </Form.Item>
        )}
      />
      <Controller
        name="email"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Email"
            required
            validateStatus={errors.email ? 'error' : ''}
            help={errors.email?.message}
          >
            <Input {...field} type="email" autoComplete="email" />
          </Form.Item>
        )}
      />
      <Controller
        name="phone"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Số điện thoại"
            required
            validateStatus={errors.phone ? 'error' : ''}
            help={errors.phone?.message}
          >
            <Input {...field} inputMode="tel" autoComplete="tel" />
          </Form.Item>
        )}
      />
      <Controller
        name="role"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Vai trò"
            required
            validateStatus={errors.role ? 'error' : ''}
            help={errors.role?.message}
          >
            <Select {...field} options={roleOptions} placeholder="Chọn vai trò hệ thống" />
          </Form.Item>
        )}
      />
      <Controller
        name="title"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Chức danh"
            required
            validateStatus={errors.title ? 'error' : ''}
            help={errors.title?.message}
          >
            <Input {...field} />
          </Form.Item>
        )}
      />
      <Controller
        name="administrativeArea"
        control={control}
        render={({ field }) => (
          <Form.Item
            label="Địa bàn phụ trách"
            required
            validateStatus={errors.administrativeArea ? 'error' : ''}
            help={errors.administrativeArea?.message}
          >
            <Input {...field} />
          </Form.Item>
        )}
      />
    </>
  );
}

function CreateUserModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      username: '',
      fullName: '',
      email: '',
      phone: '',
      title: '',
      administrativeArea: 'Xã Minh Tân (dữ liệu mô phỏng)',
    },
  });
  const mutation = useMutation({
    mutationFn: administrationApi.createUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['administration', 'users'] });
      message.success('Tạo tài khoản thành công.');
      reset();
      onClose();
    },
    onError: () => message.error('Không thể tạo tài khoản. Vui lòng kiểm tra dữ liệu và thử lại.'),
  });
  const submit = handleSubmit((values) => mutation.mutate(values));

  return (
    <Modal
      open={open}
      title="Tạo tài khoản người dùng"
      okText="Tạo tài khoản"
      cancelText="Hủy"
      confirmLoading={mutation.isPending}
      onCancel={onClose}
      onOk={() => void submit()}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Tài khoản mới sử dụng mật khẩu trình diễn theo hướng dẫn demo và phải đổi mật khẩu khi áp
        dụng với hệ thống thật.
      </Typography.Paragraph>
      <form onSubmit={submit} noValidate>
        <UserFormFields control={control} errors={errors} mode="create" />
      </form>
    </Modal>
  );
}

export function UsersPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const usersQuery = useQuery({
    queryKey: ['administration', 'users', queryText, page],
    queryFn: () => administrationApi.users({ q: queryText || undefined, page, pageSize: 10 }),
  });

  return (
    <>
      <PageTitle
        title="Quản lý người dùng"
        subtitle="Tạo tài khoản, theo dõi trạng thái và phân công đúng vai trò nghiệp vụ."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Tạo người dùng
          </Button>
        }
      />
      <SurfaceCard>
        <Flex gap={12} wrap style={{ marginBottom: 16 }}>
          <Input.Search
            aria-label="Tìm kiếm người dùng"
            placeholder="Tên đăng nhập, họ tên hoặc email"
            value={searchText}
            allowClear
            onChange={(event) => setSearchText(event.target.value)}
            onSearch={() => {
              setPage(1);
              setQueryText(searchText.trim());
            }}
            style={{ maxWidth: 420 }}
          />
        </Flex>
        {usersQuery.isLoading ? (
          <PageLoading />
        ) : usersQuery.isError ? (
          <PageError onRetry={() => void usersQuery.refetch()} />
        ) : usersQuery.data?.data.length === 0 ? (
          <PageEmpty description="Không tìm thấy người dùng phù hợp." />
        ) : (
          <Table<User>
            rowKey="id"
            dataSource={usersQuery.data?.data}
            scroll={{ x: 900 }}
            columns={[
              {
                title: 'Tên đăng nhập',
                dataIndex: 'username',
                sorter: (a, b) => a.username.localeCompare(b.username),
              },
              { title: 'Họ và tên', dataIndex: 'fullName' },
              {
                title: 'Vai trò',
                dataIndex: 'role',
                render: (role: SystemRole) => roleLabels[role],
              },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (status: User['status']) => (
                  <Tag
                    color={status === 'ACTIVE' ? 'green' : status === 'LOCKED' ? 'red' : 'default'}
                  >
                    {userStatusLabels[status]}
                  </Tag>
                ),
              },
              { title: 'Email', dataIndex: 'email' },
              {
                title: 'Thao tác',
                key: 'action',
                fixed: 'right',
                width: 110,
                render: (_, user) => (
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => navigate(`/administration/users/${user.id}`)}
                  >
                    Chi tiết
                  </Button>
                ),
              },
            ]}
            pagination={{
              current: page,
              pageSize: 10,
              total: usersQuery.data?.pagination.total,
              showTotal: (total) => `Tổng ${total} người dùng`,
              onChange: setPage,
            }}
          />
        )}
      </SurfaceCard>
      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}

function UserDetailContent({ user }: { user: User }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateUserValues>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { fullName: user.fullName, role: user.role },
  });

  useEffect(
    () => reset({ fullName: user.fullName, role: user.role }),
    [reset, user.fullName, user.role],
  );

  const updateMutation = useMutation({
    mutationFn: (values: UpdateUserValues) => administrationApi.updateUser(user.id, values),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['administration', 'user', user.id] }),
        queryClient.invalidateQueries({ queryKey: ['administration', 'users'] }),
      ]);
      message.success('Cập nhật người dùng thành công.');
      setEditOpen(false);
    },
    onError: () => message.error('Không thể cập nhật người dùng.'),
  });
  const deactivateMutation = useMutation({
    mutationFn: () => administrationApi.deactivateUser(user.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['administration', 'user', user.id] }),
        queryClient.invalidateQueries({ queryKey: ['administration', 'users'] }),
      ]);
      message.success('Đã ngừng hoạt động tài khoản.');
    },
    onError: () => message.error('Không thể ngừng hoạt động tài khoản.'),
  });

  const confirmDeactivate = () => {
    modal.confirm({
      title: 'Ngừng hoạt động tài khoản?',
      content: `Người dùng ${user.fullName} sẽ không thể đăng nhập sau thao tác này.`,
      okText: 'Ngừng hoạt động',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: async () => deactivateMutation.mutateAsync(),
    });
  };

  return (
    <>
      <PageTitle
        back
        title={user.fullName}
        subtitle={`Tài khoản ${user.username}`}
        extra={
          <Space wrap>
            <Button onClick={() => setEditOpen(true)}>Cập nhật</Button>
            <Button
              danger
              icon={<StopOutlined />}
              disabled={user.status === 'INACTIVE'}
              loading={deactivateMutation.isPending}
              onClick={confirmDeactivate}
            >
              Ngừng hoạt động
            </Button>
          </Space>
        }
      />
      <SurfaceCard title="Thông tin tài khoản">
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Tên đăng nhập">{user.username}</Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            <Tag
              color={
                user.status === 'ACTIVE' ? 'green' : user.status === 'LOCKED' ? 'red' : 'default'
              }
            >
              {userStatusLabels[user.status]}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Vai trò">{roleLabels[user.role]}</Descriptions.Item>
          <Descriptions.Item label="Chức danh">{user.title}</Descriptions.Item>
          <Descriptions.Item label="Email">{user.email}</Descriptions.Item>
          <Descriptions.Item label="Số điện thoại">{user.phone}</Descriptions.Item>
          <Descriptions.Item label="Địa bàn" span={2}>
            {user.administrativeArea}
          </Descriptions.Item>
          <Descriptions.Item label="Số lần đăng nhập sai">
            {user.failedLoginAttempts}
          </Descriptions.Item>
          <Descriptions.Item label="Cập nhật lần cuối">
            {formatDateTime(user.updatedAt)}
          </Descriptions.Item>
        </Descriptions>
      </SurfaceCard>
      <SurfaceCard
        title={`Quyền được cấp (${user.permissions?.length ?? 0})`}
        className="admin-detail-section"
      >
        <Space size={[4, 8]} wrap>
          {user.permissions?.map((permission) => (
            <Tag key={permission}>{permission}</Tag>
          ))}
        </Space>
      </SurfaceCard>
      <Modal
        open={editOpen}
        title="Cập nhật người dùng"
        okText="Lưu thay đổi"
        cancelText="Hủy"
        confirmLoading={updateMutation.isPending}
        onCancel={() => setEditOpen(false)}
        onOk={() => void handleSubmit((values) => updateMutation.mutate(values))()}
        destroyOnHidden
      >
        <form onSubmit={handleSubmit((values) => updateMutation.mutate(values))} noValidate>
          <Controller
            name="fullName"
            control={control}
            render={({ field }) => (
              <Form.Item
                label="Họ và tên"
                required
                validateStatus={errors.fullName ? 'error' : ''}
                help={errors.fullName?.message}
              >
                <Input {...field} />
              </Form.Item>
            )}
          />
          <Controller
            name="role"
            control={control}
            render={({ field }) => (
              <Form.Item
                label="Vai trò"
                required
                validateStatus={errors.role ? 'error' : ''}
                help={errors.role?.message}
              >
                <Select {...field} options={roleOptions} />
              </Form.Item>
            )}
          />
        </form>
      </Modal>
    </>
  );
}

export function UserDetailPage() {
  const { userId = '' } = useParams();
  const query = useQuery({
    queryKey: ['administration', 'user', userId],
    queryFn: () => administrationApi.user(userId),
    enabled: Boolean(userId),
  });
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;
  return <UserDetailContent user={query.data} />;
}
