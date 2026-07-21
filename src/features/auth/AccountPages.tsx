import { EditOutlined, UserOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Avatar, Button, Col, Descriptions, Form, Input, Row, Space, Tag } from 'antd';
import axios from 'axios';
import dayjs from 'dayjs';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PermissionBoundary } from '../../app/router/RouteGuards';
import { apiClient } from '../../services/api/client';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { authApi } from './api';
import { useAuth } from './AuthContext';
import { ProfileEditModal } from './ProfileEditModal';
import { mapBackendRole, roleLabels } from './roles';
import type { UserProfileDto } from './types';

const profileStatusLabels: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  VERIFIED: 'Đã xác minh',
  BANNED: 'Bị khóa',
  INACTIVE: 'Ngừng hoạt động',
};

const displayValue = (value: string | null | undefined) => value?.trim() || 'Chưa cập nhật';

const PROFILE_QUERY_KEY = ['auth', 'profile'] as const;

const firstDisplayValue = (...values: Array<string | null | undefined>) =>
  values.find((value) => value?.trim())?.trim() || 'Chưa cập nhật';

const formatDate = (value: string | null | undefined) =>
  value && dayjs(value).isValid() ? dayjs(value).format('DD/MM/YYYY') : 'Chưa cập nhật';

function formatAdministrativeArea(
  name: string | null | undefined,
  code: string | null | undefined,
) {
  const normalizedName = name?.trim();
  const normalizedCode = code?.trim();
  if (normalizedName && normalizedCode) return `${normalizedName} (${normalizedCode})`;
  return normalizedName || normalizedCode || 'Chưa cập nhật';
}

const formatGender = (value: boolean | null | undefined) =>
  value == null ? 'Chưa cập nhật' : `Giá trị hệ thống: ${String(value)}`;

function profileUpdateErrorMessage(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
  }

  switch (error.response?.status) {
    case 400:
      return 'Thông tin hồ sơ không hợp lệ. Vui lòng kiểm tra lại dữ liệu đã nhập.';
    case 403:
      return 'Bạn không có quyền cập nhật hồ sơ này.';
    case 409:
      return 'Thông tin hồ sơ đã tồn tại trên hệ thống.';
    default:
      return 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
  }
}

export function ProfilePage() {
  const profileQuery = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: authApi.getProfile,
  });

  if (profileQuery.isLoading) return <PageLoading />;
  if (profileQuery.isError || !profileQuery.data) {
    return (
      <PageError
        description="Không thể tải hồ sơ cá nhân từ hệ thống."
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  return <ProfileContent profile={profileQuery.data} />;
}

function ProfileContent({ profile }: { profile: UserProfileDto }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { syncProfileIdentity } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const mappedRole = mapBackendRole(profile.role);
  const roleLabel = mappedRole ? roleLabels[mappedRole] : 'Vai trò chưa được hỗ trợ';
  const accountName = firstDisplayValue(profile.name, profile.email);
  const fullAddress = firstDisplayValue(profile.fullAddress, profile.address);
  const legacyAddress = profile.address?.trim();
  const showLegacyAddress = Boolean(legacyAddress && legacyAddress !== fullAddress);

  const updateMutation = useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, updatedProfile);
      syncProfileIdentity(updatedProfile);
      setIsEditing(false);
      message.success('Cập nhật hồ sơ cá nhân thành công.');
    },
    onError: (error) => {
      message.error(profileUpdateErrorMessage(error));
    },
  });

  return (
    <>
      <PageTitle
        title="Hồ sơ cá nhân"
        subtitle="Thông tin được đồng bộ trực tiếp từ hệ thống Backend."
        extra={
          <PermissionBoundary permission="PROFILE_UPDATE">
            <Button type="primary" icon={<EditOutlined />} onClick={() => setIsEditing(true)}>
              Cập nhật hồ sơ
            </Button>
          </PermissionBoundary>
        }
      />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Thông tin tài khoản">
            <Space
              orientation="vertical"
              align="center"
              style={{ width: '100%', marginBottom: 20 }}
            >
              <Avatar
                size={72}
                src={profile.avatarUrl?.trim() || undefined}
                icon={<UserOutlined />}
                alt={`Ảnh đại diện của ${accountName}`}
              />
              <strong>{accountName}</strong>
            </Space>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Mã người dùng">
                {displayValue(profile.userId)}
              </Descriptions.Item>
              <Descriptions.Item label="Email">{displayValue(profile.email)}</Descriptions.Item>
              <Descriptions.Item label="Vai trò">
                <Tag color={mappedRole ? 'blue' : 'orange'}>{roleLabel}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Vai trò Backend">
                {displayValue(profile.role)}
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={profile.status === 'ACTIVE' ? 'green' : 'default'}>
                  {profileStatusLabels[profile.status] ?? displayValue(profile.status)}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Định danh đã xác minh">
                {profile.nationalIdVerified ? 'Đã xác minh' : 'Chưa xác minh'}
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={15}>
          <SurfaceCard title="Thông tin cá nhân">
            <Descriptions column={{ xs: 1, md: 2 }} bordered size="small">
              <Descriptions.Item label="Họ và tên">{displayValue(profile.name)}</Descriptions.Item>
              <Descriptions.Item label="Ngày sinh">{formatDate(profile.dob)}</Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                {displayValue(profile.phone)}
              </Descriptions.Item>
              <Descriptions.Item label="Số định danh">
                {displayValue(profile.nationalId)}
              </Descriptions.Item>
              <Descriptions.Item label="Giới tính" span="filled">
                {formatGender(profile.gender)}
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
        <Col xs={24}>
          <SurfaceCard title="Thông tin địa chỉ">
            <Descriptions column={{ xs: 1, md: 2 }} bordered size="small">
              <Descriptions.Item label="Tỉnh/Thành phố">
                {formatAdministrativeArea(profile.provinceName, profile.provinceCode)}
              </Descriptions.Item>
              <Descriptions.Item label="Phường/Xã">
                {formatAdministrativeArea(profile.wardName, profile.wardCode)}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ chi tiết" span="filled">
                {displayValue(profile.specificAddress)}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ đầy đủ" span="filled">
                {fullAddress}
              </Descriptions.Item>
              {showLegacyAddress ? (
                <Descriptions.Item label="Địa chỉ cũ" span="filled">
                  {legacyAddress}
                </Descriptions.Item>
              ) : null}
            </Descriptions>
          </SurfaceCard>
        </Col>
      </Row>
      <ProfileEditModal
        open={isEditing}
        profile={profile}
        loading={updateMutation.isPending}
        onCancel={() => setIsEditing(false)}
        onSubmit={(payload) => updateMutation.mutate(payload)}
      />
    </>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    newPassword: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.'),
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export function ChangePasswordPage() {
  const { message } = App.useApp();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const submit = async (values: z.infer<typeof passwordSchema>) => {
    try {
      await apiClient.post('/auth/change-password', values);
      reset();
      message.success('Đổi mật khẩu thành công.');
    } catch (error: any) {
      message.error(error?.response?.data?.message ?? 'Thông tin nhập vào không hợp lệ.');
    }
  };

  return (
    <>
      <PageTitle
        title="Đổi mật khẩu"
        subtitle="Chức năng này vẫn sử dụng Mock API trong Phase 1."
      />
      <SurfaceCard>
        <form onSubmit={handleSubmit(submit)} style={{ maxWidth: 600 }}>
          {(
            [
              ['currentPassword', 'Mật khẩu hiện tại'],
              ['newPassword', 'Mật khẩu mới'],
              ['confirmPassword', 'Xác nhận mật khẩu mới'],
            ] as const
          ).map(([name, label]) => (
            <Form.Item
              key={name}
              label={label}
              required
              validateStatus={errors[name] ? 'error' : ''}
              help={errors[name]?.message}
            >
              <Controller
                name={name}
                control={control}
                render={({ field }) => <Input.Password {...field} size="large" />}
              />
            </Form.Item>
          ))}
          <Button type="primary" htmlType="submit" loading={isSubmitting}>
            Đổi mật khẩu
          </Button>
        </form>
      </SurfaceCard>
    </>
  );
}
