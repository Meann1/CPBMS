import {
  BankOutlined,
  CheckCircleOutlined,
  LockOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { App, Button, Card, Checkbox, Divider, Form, Input, Space, Steps, Typography } from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { apiClient } from '../../services/api/client';
import { PublicBrandLink } from '../../shared/components/PublicBrandLink';
import { useAuth } from './AuthContext';
import { roleLandingRoutes, UnsupportedBackendRoleError } from './roles';

const loginSchema = z.object({
  credential: z.string().min(1, 'Vui lòng nhập email hoặc số điện thoại.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
  remember: z.boolean().optional(),
});

type LoginValues = z.infer<typeof loginSchema>;

function loginErrorMessage(error: unknown): string {
  if (error instanceof UnsupportedBackendRoleError) return error.message;
  if (!axios.isAxiosError(error)) return 'Không thể kết nối đến hệ thống. Vui lòng thử lại.';
  if (error.response?.status === 400) {
    return 'Dữ liệu đăng nhập không hợp lệ. Vui lòng kiểm tra lại.';
  }
  if (error.response?.status === 401) return 'Tài khoản hoặc mật khẩu không chính xác.';
  if (!error.response || error.response.status >= 500) {
    return 'Không thể kết nối đến hệ thống. Vui lòng thử lại.';
  }
  if (error.response.status === 423) {
    return 'Tài khoản đang tạm khóa. Vui lòng thử lại sau.';
  }
  if (error.response.status === 429) {
    return 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.';
  }
  if (error.response.status === 403) {
    return 'Tài khoản không hoạt động hoặc đã bị cấm.';
  }
  return 'Đăng nhập không thành công. Vui lòng thử lại.';
}

function AuthShell({
  children,
  mode = 'login',
  showHomeBrand = false,
}: {
  children: ReactNode;
  mode?: 'login' | 'register';
  showHomeBrand?: boolean;
}) {
  return (
    <main className="auth-layout">
      <section className="auth-intro" aria-label="Giới thiệu hệ thống">
        {showHomeBrand ? (
          <PublicBrandLink tone="inverse" className="auth-home-brand" showBackIcon />
        ) : (
          <BankOutlined style={{ fontSize: 42 }} />
        )}
        <Typography.Title level={1}>
          {mode === 'register'
            ? 'Đăng ký dịch vụ an sinh trực tuyến'
            : 'Quản lý an sinh xã hội cấp xã'}
        </Typography.Title>
        <Typography.Paragraph>
          Cổng dịch vụ thống nhất giúp người dân nộp và theo dõi hồ sơ, đồng thời hỗ trợ cán bộ xử
          lý minh bạch theo đúng thẩm quyền.
        </Typography.Paragraph>
        <div className="auth-benefits">
          {[
            'Tra cứu chính sách và điều kiện hưởng rõ ràng',
            'Theo dõi tiến độ hồ sơ theo từng bước xử lý',
            'Nhận thông báo, bổ sung tài liệu và kết quả trực tuyến',
          ].map((text) => (
            <div className="auth-benefit" key={text}>
              <CheckCircleOutlined /> &nbsp; {text}
            </div>
          ))}
        </div>
      </section>
      <section className="auth-panel">{children}</section>
    </main>
  );
}

export function LoginPage() {
  const { login, isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = App.useApp();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { credential: '', password: '', remember: false },
  });

  if (isAuthenticated && user) {
    return <Navigate to={roleLandingRoutes[user.role]} replace />;
  }

  const submit = async (values: LoginValues) => {
    try {
      const loggedInUser = await login(values.credential, values.password);
      message.success('Đăng nhập thành công.');
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? roleLandingRoutes[loggedInUser.role], { replace: true });
    } catch (error: unknown) {
      message.error(loginErrorMessage(error));
    }
  };

  return (
    <AuthShell showHomeBrand>
      <Card className="auth-card" variant="borderless">
        <Typography.Title level={2}>Đăng nhập</Typography.Title>
        <Typography.Paragraph type="secondary">
          Nhập thông tin tài khoản để tiếp tục vào đúng không gian nghiệp vụ.
        </Typography.Paragraph>
        <form className="login-form" onSubmit={handleSubmit(submit)} noValidate>
          <Form.Item
            className="login-credential-field"
            layout="vertical"
            label="Số điện thoại hoặc email"
            validateStatus={errors.credential ? 'error' : ''}
            help={errors.credential?.message}
            required
          >
            <Controller
              name="credential"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  className="login-credential-input"
                  size="large"
                  prefix={<UserOutlined />}
                  autoComplete="username"
                />
              )}
            />
          </Form.Item>
          <Form.Item
            className="login-credential-field"
            layout="vertical"
            label="Mật khẩu"
            validateStatus={errors.password ? 'error' : ''}
            help={errors.password?.message}
            required
          >
            <Controller
              name="password"
              control={control}
              render={({ field }) => (
                <Input.Password
                  {...field}
                  className="login-credential-input"
                  size="large"
                  prefix={<LockOutlined />}
                  autoComplete="current-password"
                />
              )}
            />
          </Form.Item>
          <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 18 }}>
            <Controller
              name="remember"
              control={control}
              render={({ field }) => (
                <Checkbox checked={field.value} onChange={field.onChange}>
                  Ghi nhớ tài khoản
                </Checkbox>
              )}
            />
            <Link to="/auth/forgot-password">Quên mật khẩu?</Link>
          </Space>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={isSubmitting}
            disabled={isLoading || isSubmitting}
          >
            Đăng nhập
          </Button>
        </form>
        <Divider />
        <Typography.Paragraph style={{ textAlign: 'center', marginBottom: 0 }}>
          Chưa có tài khoản? <Link to="/auth/register">Đăng ký ngay</Link>
        </Typography.Paragraph>
      </Card>
    </AuthShell>
  );
}

const registerSchema = z
  .object({
    citizenId: z.string().regex(/^\d{12}$/, 'Số CCCD phải gồm 12 chữ số.'),
    fullName: z.string().min(2, 'Vui lòng nhập đầy đủ họ và tên.'),
    email: z.string().email('Email không hợp lệ.'),
    phone: z.string().regex(/^0\d{9}$/, 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0.'),
    username: z.string().min(4, 'Tên đăng nhập phải có ít nhất 4 ký tự.'),
    password: z
      .string()
      .min(8, 'Mật khẩu phải có ít nhất 8 ký tự.')
      .regex(/[A-Z]/, 'Mật khẩu phải có chữ hoa.')
      .regex(/[a-z]/, 'Mật khẩu phải có chữ thường.')
      .regex(/\d/, 'Mật khẩu phải có chữ số.'),
    confirmPassword: z.string(),
    verificationCode: z.string().length(6, 'Mã xác thực phải gồm 6 ký tự.'),
    accepted: z.literal(true, { message: 'Bạn cần đồng ý với điều khoản sử dụng.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [codeSent, setCodeSent] = useState(false);
  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      citizenId: '',
      fullName: '',
      email: '',
      phone: '',
      username: '',
      password: '',
      confirmPassword: '',
      verificationCode: '',
      accepted: false as true,
    },
  });

  const sendCode = async () => {
    const { email, phone } = getValues();
    if (!email && !phone) {
      message.error('Vui lòng nhập email hoặc số điện thoại hợp lệ.');
      return;
    }
    await apiClient.post('/auth/send-verification', { email, phone, purpose: 'REGISTER' });
    setCodeSent(true);
    message.success('Mã xác thực đã được gửi đến thông tin liên hệ đã đăng ký.');
  };

  const submit = async (values: RegisterValues) => {
    try {
      await apiClient.post('/auth/register', values);
      message.success('Đăng ký tài khoản thành công.');
      navigate('/auth/login');
    } catch (error: any) {
      message.error(error?.response?.data?.message ?? 'Thông tin nhập vào không hợp lệ.');
    }
  };

  return (
    <AuthShell mode="register" showHomeBrand>
      <Card className="auth-card" variant="borderless">
        <Typography.Title level={2}>Tạo tài khoản công dân</Typography.Title>
        <Typography.Paragraph type="secondary">
          Dữ liệu chỉ phục vụ bản trình diễn học thuật, không kết nối VNeID.
        </Typography.Paragraph>
        <Steps
          size="small"
          current={codeSent ? 1 : 0}
          items={[{ title: 'Thông tin' }, { title: 'Xác thực' }]}
          style={{ marginBottom: 24 }}
        />
        <form className="register-form" onSubmit={handleSubmit(submit)} noValidate>
          {[
            ['citizenId', 'Số CCCD / định danh', <SafetyCertificateOutlined key="id" />],
            ['fullName', 'Họ và tên', <UserOutlined key="name" />],
            ['email', 'Email', <MailOutlined key="email" />],
            ['phone', 'Số điện thoại', <PhoneOutlined key="phone" />],
            ['username', 'Tên đăng nhập', <UserOutlined key="username" />],
          ].map(([name, label, icon]) => (
            <Form.Item
              key={String(name)}
              className="register-full-field"
              layout="vertical"
              label={String(label)}
              required
              validateStatus={errors[name as keyof RegisterValues] ? 'error' : ''}
              help={errors[name as keyof RegisterValues]?.message}
            >
              <Controller
                name={name as keyof RegisterValues}
                control={control}
                render={({ field }) => (
                  <Input
                    {...(field as any)}
                    className="register-input"
                    size="large"
                    prefix={icon}
                  />
                )}
              />
            </Form.Item>
          ))}
          <div className="register-password-row">
            <Form.Item
              className="register-password-field"
              layout="vertical"
              label="Mật khẩu"
              required
              validateStatus={errors.password ? 'error' : ''}
              help={errors.password?.message}
            >
              <Controller
                name="password"
                control={control}
                render={({ field }) => (
                  <Input.Password {...field} className="register-input" size="large" />
                )}
              />
            </Form.Item>
            <Form.Item
              className="register-password-field"
              layout="vertical"
              label="Xác nhận mật khẩu"
              required
              validateStatus={errors.confirmPassword ? 'error' : ''}
              help={errors.confirmPassword?.message}
            >
              <Controller
                name="confirmPassword"
                control={control}
                render={({ field }) => (
                  <Input.Password {...field} className="register-input" size="large" />
                )}
              />
            </Form.Item>
          </div>
          <Form.Item
            className="register-otp-field"
            layout="vertical"
            label="Mã xác thực"
            required
            validateStatus={errors.verificationCode ? 'error' : ''}
            help={errors.verificationCode?.message}
          >
            <Space.Compact block className="register-otp-group">
              <Controller
                name="verificationCode"
                control={control}
                render={({ field }) => (
                  <Input {...field} className="register-otp-input" size="large" maxLength={6} />
                )}
              />
              <Button size="large" onClick={() => void sendCode()}>
                {codeSent ? 'Gửi lại mã' : 'Gửi mã OTP'}
              </Button>
            </Space.Compact>
          </Form.Item>
          <Form.Item
            validateStatus={errors.accepted ? 'error' : ''}
            help={errors.accepted?.message}
          >
            <Controller
              name="accepted"
              control={control}
              render={({ field }) => (
                <Checkbox checked={field.value} onChange={field.onChange}>
                  Tôi đồng ý với điều khoản sử dụng và chính sách bảo mật của bản demo.
                </Checkbox>
              )}
            />
          </Form.Item>
          <Button type="primary" size="large" htmlType="submit" block loading={isSubmitting}>
            Đăng ký tài khoản
          </Button>
        </form>
        <Divider />
        <Typography.Paragraph style={{ textAlign: 'center', marginBottom: 0 }}>
          Đã có tài khoản? <Link to="/auth/login">Đăng nhập</Link>
        </Typography.Paragraph>
      </Card>
    </AuthShell>
  );
}

const forgotSchema = z
  .object({
    contact: z.string().min(1, 'Vui lòng nhập email hoặc số điện thoại đã đăng ký.'),
    verificationCode: z.string().length(6, 'Mã xác thực phải gồm 6 ký tự.'),
    password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.'),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận không khớp.',
  });

export function ForgotPasswordPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [sent, setSent] = useState(false);
  const {
    control,
    getValues,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { contact: '', verificationCode: '', password: '', confirmPassword: '' },
  });

  const sendCode = async () => {
    const contact = getValues('contact');
    if (!contact) {
      message.error('Vui lòng nhập thông tin liên hệ đã đăng ký.');
      return;
    }
    await apiClient.post('/auth/send-verification', { contact, purpose: 'RESET_PASSWORD' });
    setSent(true);
    message.success('Mã xác thực đã được gửi đến thông tin liên hệ đã đăng ký.');
  };

  const submit = async (values: z.infer<typeof forgotSchema>) => {
    try {
      await apiClient.post('/auth/reset-password', values);
      message.success('Đặt lại mật khẩu thành công.');
      navigate('/auth/login');
    } catch (error: any) {
      message.error(error?.response?.data?.message ?? 'Mã xác thực không hợp lệ hoặc đã hết hạn.');
    }
  };

  return (
    <AuthShell>
      <Card className="auth-card" variant="borderless">
        <Typography.Title level={2}>Quên mật khẩu</Typography.Title>
        <Typography.Paragraph type="secondary">
          Xác minh thông tin liên hệ để đặt lại mật khẩu của bạn.
        </Typography.Paragraph>
        <form onSubmit={handleSubmit(submit)}>
          <Form.Item
            label="Email hoặc số điện thoại"
            required
            validateStatus={errors.contact ? 'error' : ''}
            help={errors.contact?.message}
          >
            <Space.Compact block>
              <Controller
                name="contact"
                control={control}
                render={({ field }) => <Input {...field} size="large" prefix={<MailOutlined />} />}
              />
              <Button size="large" onClick={() => void sendCode()}>
                {sent ? 'Gửi lại mã' : 'Gửi mã'}
              </Button>
            </Space.Compact>
          </Form.Item>
          <Form.Item
            label="Mã xác thực"
            required
            validateStatus={errors.verificationCode ? 'error' : ''}
            help={errors.verificationCode?.message}
          >
            <Controller
              name="verificationCode"
              control={control}
              render={({ field }) => <Input {...field} size="large" maxLength={6} />}
            />
          </Form.Item>
          <Form.Item
            label="Mật khẩu mới"
            required
            validateStatus={errors.password ? 'error' : ''}
            help={errors.password?.message}
          >
            <Controller
              name="password"
              control={control}
              render={({ field }) => <Input.Password {...field} size="large" />}
            />
          </Form.Item>
          <Form.Item
            label="Xác nhận mật khẩu mới"
            required
            validateStatus={errors.confirmPassword ? 'error' : ''}
            help={errors.confirmPassword?.message}
          >
            <Controller
              name="confirmPassword"
              control={control}
              render={({ field }) => <Input.Password {...field} size="large" />}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={isSubmitting}>
            Đặt lại mật khẩu
          </Button>
        </form>
        <Divider />
        <Link to="/auth/login">Quay lại đăng nhập</Link>
      </Card>
    </AuthShell>
  );
}
