import { Alert, Space } from 'antd';
import { PageTitle } from '../../../shared/components/PageElements';
import { SupportRequestForm } from '../components/SupportRequestForm';

export function FeedbackPage() {
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Phản ánh, kiến nghị"
        subtitle="Gửi phản ánh về quy trình phục vụ hoặc đề xuất để nâng cao chất lượng dịch vụ."
      />
      <Alert
        showIcon
        type="warning"
        title="Không nhập mật khẩu, mã OTP hoặc thông tin bí mật trong nội dung phản ánh."
      />
      <SupportRequestForm mode="FEEDBACK" />
    </Space>
  );
}
