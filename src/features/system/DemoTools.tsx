import { BugOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Alert, Button, Drawer, FloatButton, Form, Select, Space, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../services/api/client';
import { useAuth } from '../auth/AuthContext';
import type { MockScenario } from '../../shared/types/domain';

const scenarios: Array<{ value: MockScenario; label: string }> = [
  { value: 'success', label: 'Thành công' },
  { value: 'empty', label: 'Danh sách rỗng' },
  { value: 'validation-error', label: 'Lỗi kiểm tra dữ liệu' },
  { value: 'business-error', label: 'Lỗi quy tắc nghiệp vụ' },
  { value: 'forbidden', label: 'Không có quyền' },
  { value: 'server-error', label: 'Lỗi máy chủ' },
  { value: 'ocr-failure', label: 'OCR thất bại' },
  { value: 'signature-failure', label: 'Ký số thất bại' },
  { value: 'notification-failure', label: 'Gửi thông báo ngoài thất bại' },
  { value: 'backup-failure', label: 'Sao lưu thất bại' },
];

export function DemoTools() {
  const [open, setOpen] = useState(false);
  const [scenario, setScenario] = useState<MockScenario>('success');
  const [busy, setBusy] = useState(false);
  const { modal, message } = App.useApp();
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    void apiClient
      .get<{ scenario: MockScenario }>('/mock/scenario')
      .then((response) => setScenario(response.data.scenario))
      .catch(() => undefined);
  }, [open]);

  if (!import.meta.env.DEV) return null;

  const changeScenario = async (value: MockScenario) => {
    setScenario(value);
    await apiClient.patch('/mock/scenario', { scenario: value });
    message.success('Đã đổi kịch bản Mock API. Hãy làm mới dữ liệu trên trang nếu cần.');
  };

  const reset = () => {
    modal.confirm({
      title: 'Đặt lại toàn bộ dữ liệu demo?',
      content: 'Mọi thay đổi trong trình duyệt hiện tại sẽ bị xóa và khôi phục về seed data.',
      okText: 'Đặt lại dữ liệu',
      cancelText: 'Hủy',
      okButtonProps: { danger: true },
      onOk: async () => {
        setBusy(true);
        try {
          await logout().catch(() => undefined);
          await apiClient.post('/mock/reset');
          navigate('/auth/login', { replace: true });
          window.location.reload();
        } finally {
          setBusy(false);
        }
      },
    });
  };

  return (
    <>
      <FloatButton
        icon={<BugOutlined />}
        tooltip="Công cụ dữ liệu demo"
        onClick={() => setOpen(true)}
      />
      <Drawer
        title="Công cụ demo (chỉ development)"
        width={390}
        open={open}
        onClose={() => setOpen(false)}
      >
        <Space direction="vertical" size={18} style={{ width: '100%' }}>
          <Alert
            showIcon
            type="info"
            title="Dữ liệu chỉ mang tính mô phỏng"
            description="Kịch bản được lưu cho origin trình duyệt hiện tại và áp dụng cho các request liên quan."
          />
          <Form.Item label="Kịch bản Mock API">
            <Select
              value={scenario}
              options={scenarios}
              onChange={(value) => void changeScenario(value)}
            />
          </Form.Item>
          <div>
            <Typography.Title level={5}>Khôi phục seed data</Typography.Title>
            <Typography.Paragraph type="secondary">
              Đăng xuất, xóa trạng thái nghiệp vụ đã thay đổi và khôi phục dữ liệu ban đầu.
            </Typography.Paragraph>
            <Button danger block icon={<ReloadOutlined />} loading={busy} onClick={reset}>
              Đặt lại dữ liệu demo
            </Button>
          </div>
        </Space>
      </Drawer>
    </>
  );
}
