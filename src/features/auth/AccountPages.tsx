import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Col, Descriptions, Form, Input, Row, Tag } from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { apiClient } from '../../services/api/client';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import type { User } from '../../shared/types/domain';
import { useAuth } from './AuthContext';

const profileSchema = z.object({
  fullName: z.string().min(2, 'Vui lòng nhập họ và tên.'),
  email: z.string().email('Email không hợp lệ.'),
  phone: z.string().regex(/^0\d{9}$/, 'Số điện thoại không hợp lệ.'),
  address: z.string().min(5, 'Vui lòng nhập địa chỉ.'),
});

export function ProfilePage() {
  const { user, updateLocalUser } = useAuth();
  const { message } = App.useApp();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: {
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      address: user?.administrativeArea ?? 'Phường Minh Khai, Hà Nội',
    },
  });

  if (!user) return null;

  const submit = async (values: z.infer<typeof profileSchema>) => {
    const response = await apiClient.patch<{ user: User }>('/users/me', values);
    updateLocalUser(response.data.user);
    message.success('Lưu thông tin thành công.');
  };

  return (
    <>
      <PageTitle
        title="Hồ sơ cá nhân"
        subtitle="Kiểm tra và cập nhật thông tin liên hệ được phép."
      />
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Thông tin tài khoản">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Tên đăng nhập">{user.username}</Descriptions.Item>
              <Descriptions.Item label="Vai trò">
                <Tag color="blue">{user.title ?? user.role}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <Tag color="green">Đang hoạt động</Tag>
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={15}>
          <SurfaceCard title="Thông tin liên hệ">
            <form onSubmit={handleSubmit(submit)}>
              {(['fullName', 'email', 'phone', 'address'] as const).map((name) => {
                const labels = {
                  fullName: 'Họ và tên',
                  email: 'Email',
                  phone: 'Số điện thoại',
                  address: 'Địa chỉ',
                };
                return (
                  <Form.Item
                    key={name}
                    label={labels[name]}
                    required
                    validateStatus={errors[name] ? 'error' : ''}
                    help={errors[name]?.message}
                  >
                    <Controller
                      name={name}
                      control={control}
                      render={({ field }) => <Input {...field} size="large" />}
                    />
                  </Form.Item>
                );
              })}
              <Button type="primary" htmlType="submit" loading={isSubmitting}>
                Lưu thay đổi
              </Button>
            </form>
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
        subtitle="Mật khẩu mới phải tuân thủ chính sách an toàn tài khoản."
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
