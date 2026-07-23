import { EyeOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Flex, Input, Space, Table, Tag } from 'antd';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { backendErrorDescription } from '../../services/api/backendContracts';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { administrationApi } from './api';
import { formatDateTime } from './labels';
import type { AdminUserDetail, AdminUserListItem } from './types';

const accountStatusLabels: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  VERIFIED: 'Đã xác minh',
  INACTIVE: 'Ngừng hoạt động',
  BANNED: 'Bị cấm',
};

function AccountStatusTag({
  status,
  tempLocked,
}: {
  status: string;
  tempLocked?: boolean;
}) {
  if (tempLocked) return <Tag color="orange">Khóa tạm thời</Tag>;
  const color =
    status === 'ACTIVE' || status === 'VERIFIED'
      ? 'green'
      : status === 'BANNED'
        ? 'red'
        : 'default';
  return <Tag color={color}>{accountStatusLabels[status] ?? status}</Tag>;
}

function display(value: string | number | null | undefined): string | number {
  return value === null || value === undefined || value === '' ? '—' : value;
}

export function UsersPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const usersQuery = useQuery({
    queryKey: ['administration', 'users', 'real-read-only', queryText, page],
    queryFn: () => administrationApi.users({ q: queryText || undefined, page, pageSize: 10 }),
  });

  return (
    <>
      <PageTitle
        title="Danh sách người dùng"
        subtitle="Tra cứu tài khoản từ Backend. Phạm vi tích hợp hiện tại chỉ cho phép xem."
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={usersQuery.isFetching}
            onClick={() => void usersQuery.refetch()}
          >
            Làm mới
          </Button>
        }
      />
      <Alert
        type="info"
        showIcon
        title="Chế độ chỉ đọc"
        description="Tạo, cập nhật, đổi trạng thái, đặt lại mật khẩu và phân vai trò chưa thuộc phạm vi tích hợp đã xác minh."
        style={{ marginBottom: 16 }}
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
          <PageError
            description={backendErrorDescription(usersQuery.error)}
            onRetry={() => void usersQuery.refetch()}
          />
        ) : usersQuery.data?.items.length === 0 ? (
          <PageEmpty description="Không tìm thấy người dùng phù hợp." />
        ) : (
          <Table<AdminUserListItem>
            rowKey="id"
            dataSource={usersQuery.data?.items}
            scroll={{ x: 900 }}
            columns={[
              { title: 'Tên đăng nhập', dataIndex: 'username' },
              { title: 'Họ và tên', dataIndex: 'name' },
              {
                title: 'Vai trò',
                dataIndex: 'roleName',
                render: (roleName: string | null) => roleName || '—',
              },
              {
                title: 'Trạng thái',
                render: (_, user) => (
                  <AccountStatusTag status={user.status} tempLocked={user.tempLocked} />
                ),
              },
              {
                title: 'Email',
                dataIndex: 'email',
                render: (email: string | null) => email || '—',
              },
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
              total: usersQuery.data?.total,
              showTotal: (total) => `Tổng ${total} người dùng`,
              onChange: setPage,
            }}
          />
        )}
      </SurfaceCard>
    </>
  );
}

function UserDetailContent({ user }: { user: AdminUserDetail }) {
  return (
    <>
      <PageTitle
        back
        title={user.name}
        subtitle={`Tài khoản ${user.username}`}
        extra={<AccountStatusTag status={user.status} tempLocked={user.tempLocked} />}
      />
      <Alert
        type="info"
        showIcon
        title="Thông tin chỉ đọc từ Backend"
        description="Màn hình không gửi yêu cầu tạo, cập nhật, khóa tài khoản hoặc thay đổi quyền."
        style={{ marginBottom: 16 }}
      />
      <SurfaceCard title="Thông tin tài khoản">
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Mã người dùng">{user.id}</Descriptions.Item>
          <Descriptions.Item label="Tên đăng nhập">{user.username}</Descriptions.Item>
          <Descriptions.Item label="Họ và tên">{user.name}</Descriptions.Item>
          <Descriptions.Item label="Vai trò">
            {display(user.roleName)}
            {user.roleId !== null ? ` · ID ${user.roleId}` : ''}
          </Descriptions.Item>
          <Descriptions.Item label="Email">{display(user.email)}</Descriptions.Item>
          <Descriptions.Item label="Số điện thoại">{display(user.phone)}</Descriptions.Item>
          <Descriptions.Item label="Chức danh">{display(user.position)}</Descriptions.Item>
          <Descriptions.Item label="Địa bàn phụ trách">
            {display(user.assignedArea)}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày sinh">{display(user.dob)}</Descriptions.Item>
          <Descriptions.Item label="Định danh đã xác minh">
            {user.nationalIdVerified === null
              ? '—'
              : user.nationalIdVerified
                ? 'Đã xác minh'
                : 'Chưa xác minh'}
          </Descriptions.Item>
          <Descriptions.Item label="Số lần đăng nhập sai">
            {display(user.failedLoginAttempts)}
          </Descriptions.Item>
          <Descriptions.Item label="Khóa đến">
            {user.lockedUntil ? formatDateTime(user.lockedUntil) : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Đăng nhập gần nhất">
            {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Ngày tạo">{display(user.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="Ngày cập nhật">{display(user.updatedAt)}</Descriptions.Item>
        </Descriptions>
      </SurfaceCard>
      <Space style={{ marginTop: 16 }}>
        <Tag>Không hiển thị mật khẩu</Tag>
        <Tag>Không hiển thị token</Tag>
        <Tag>Không hiển thị số định danh đầy đủ</Tag>
      </Space>
    </>
  );
}

export function UserDetailPage() {
  const { userId = '' } = useParams();
  const query = useQuery({
    queryKey: ['administration', 'user', 'real-read-only', userId],
    queryFn: () => administrationApi.user(userId),
    enabled: Boolean(userId),
  });
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) {
    return (
      <PageError
        description={backendErrorDescription(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return <UserDetailContent user={query.data} />;
}
