import { Alert, Space } from 'antd';
import { PageTitle } from '../../../shared/components/PageElements';
import { SupportRequestForm } from '../components/SupportRequestForm';

export function SupportPage() {
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Yêu cầu hỗ trợ"
        subtitle="Gửi câu hỏi về chính sách, hồ sơ hoặc sự cố khi sử dụng cổng dịch vụ."
      />
      <Alert
        showIcon
        type="info"
        title="Cung cấp mã hồ sơ trong nội dung nếu yêu cầu liên quan đến một hồ sơ cụ thể."
      />
      <SupportRequestForm mode="SUPPORT" />
    </Space>
  );
}
