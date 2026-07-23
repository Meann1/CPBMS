import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Space, Table, Tag } from 'antd';
import { useState } from 'react';
import { backendErrorDescription } from '../../../services/api/backendContracts';
import { PageEmpty, PageError, PageLoading } from '../../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { SupportRequestForm } from '../components/SupportRequestForm';
import { useMySupportRequests } from '../hooks';
import type { CitizenSupportRequest, SupportRequestCategory } from '../types';

const categoryLabels: Record<SupportRequestCategory, string> = {
  APPLICATION_GUIDANCE: 'Hướng dẫn hồ sơ',
  POLICY_CLARIFICATION: 'Giải thích chính sách',
  TECHNICAL_ISSUE: 'Sự cố kỹ thuật',
};

const statusLabels: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
};

export function SupportPage() {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const requests = useMySupportRequests({ page, pageSize });

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Yêu cầu hỗ trợ"
        subtitle="Gửi và theo dõi các yêu cầu hỗ trợ của chính tài khoản đang đăng nhập."
      />
      <Alert
        showIcon
        type="info"
        title="Chỉ sử dụng ba nhóm nội dung đã được Backend hỗ trợ"
        description="Hướng dẫn hồ sơ, giải thích chính sách và sự cố kỹ thuật. Phản ánh/kiến nghị vẫn là chức năng riêng."
      />
      <SupportRequestForm mode="SUPPORT" />
      <SurfaceCard
        title="Yêu cầu của tôi"
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={requests.isFetching}
            onClick={() => void requests.refetch()}
          >
            Làm mới
          </Button>
        }
      >
        {requests.isLoading ? (
          <PageLoading />
        ) : requests.isError ? (
          <PageError
            description={backendErrorDescription(requests.error)}
            onRetry={() => void requests.refetch()}
          />
        ) : requests.data?.items.length === 0 ? (
          <PageEmpty description="Bạn chưa có yêu cầu hỗ trợ nào." />
        ) : (
          <Table<CitizenSupportRequest>
            rowKey="id"
            dataSource={requests.data?.items}
            scroll={{ x: 760 }}
            columns={[
              {
                title: 'Request ID',
                dataIndex: 'id',
                render: (id: string) => <span style={{ fontFamily: 'monospace' }}>{id}</span>,
              },
              {
                title: 'Số tham chiếu',
                dataIndex: 'referenceNumber',
                render: (value?: string) => value || '—',
              },
              { title: 'Tiêu đề', dataIndex: 'subject' },
              {
                title: 'Nhóm nội dung',
                dataIndex: 'category',
                render: (category: SupportRequestCategory) =>
                  categoryLabels[category] ?? category,
              },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (status: string) => (
                  <Tag color={status === 'RESOLVED' ? 'green' : status === 'PENDING' ? 'gold' : 'blue'}>
                    {statusLabels[status] ?? status}
                  </Tag>
                ),
              },
              {
                title: 'Ngày gửi',
                dataIndex: 'submissionDate',
                render: (value?: string) => value || '—',
              },
            ]}
            pagination={{
              current: page,
              pageSize,
              total: requests.data?.total,
              showTotal: (total) => `Tổng ${total} yêu cầu`,
              onChange: setPage,
            }}
          />
        )}
      </SurfaceCard>
    </Space>
  );
}
