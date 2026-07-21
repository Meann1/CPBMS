import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { App, Button, Col, Descriptions, Form, Input, Row, Tag } from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient } from '../../services/api/client';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { authApi } from './api';
import { mapBackendRole, roleLabels } from './roles';

const profileStatusLabels: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  VERIFIED: 'Đã xác minh',
  BANNED: 'Bị khóa',
  INACTIVE: 'Ngừng hoạt động',
};

const displayValue = (value: string | null | undefined) => value?.trim() || 'Chưa cập nhật';

export function ProfilePage() {
  const profileQuery = useQuery({
    queryKey: ['auth', 'profile'],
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

  const profile = profileQuery.data;
  const mappedRole = mapBackendRole(profile.role);
  const roleLabel = mappedRole ? roleLabels[mappedRole] : 'Vai trò chưa được hỗ trợ';

  return (
    <>
      <PageTitle
        title="Hồ sơ cá nhân"
        subtitle="Thông tin được đồng bộ trực tiếp từ hệ thống Backend."
      />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Thông tin tài khoản">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Email">{profile.email}</Descriptions.Item>
              <Descriptions.Item label="Vai trò">
                <Tag color={mappedRole ? 'blue' : 'orange'}>{roleLabel}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color={profile.status === 'ACTIVE' ? 'green' : 'default'}>
                  {profileStatusLabels[profile.status] ?? profile.status}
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
              <Descriptions.Item label="Ngày sinh">{displayValue(profile.dob)}</Descriptions.Item>
              <Descriptions.Item label="Số điện thoại">
                {displayValue(profile.phone)}
              </Descriptions.Item>
              <Descriptions.Item label="Số định danh">
                {displayValue(profile.nationalId)}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ" span={2}>
                {displayValue(profile.fullAddress ?? profile.address)}
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
      </Row>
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
