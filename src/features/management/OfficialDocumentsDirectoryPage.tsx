import { EyeOutlined, PrinterOutlined, SearchOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Descriptions, Drawer, Input, Space, Table, Typography } from 'antd';
import { useMemo, useState } from 'react';
import type { OfficialDocument } from '../../shared/types/domain';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, StatusTag, SurfaceCard } from '../../shared/components/PageElements';
import { managementApi } from './api';
import { formatDate } from './format';

export function OfficialDocumentsDirectoryPage() {
  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<OfficialDocument | null>(null);
  const query = useQuery({
    queryKey: ['official-documents'],
    queryFn: () => managementApi.list<OfficialDocument>('/official-documents'),
  });
  const items = useMemo(() => {
    const value = keyword.trim().toLocaleLowerCase('vi');
    return (query.data ?? []).filter((item) =>
      [item.documentCode, item.title, item.applicationId]
        .join(' ')
        .toLocaleLowerCase('vi')
        .includes(value),
    );
  }, [keyword, query.data]);
  return (
    <>
      <PageTitle
        title="Danh mục văn bản chính thức"
        subtitle="Tra cứu bản đọc-only của các quyết định đã tạo, ký hoặc ban hành liên quan công tác quản lý."
        extra={
          <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
            In danh sách
          </Button>
        }
      />
      <SurfaceCard>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Tìm số văn bản, tiêu đề hoặc mã hồ sơ"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          style={{ width: 420, maxWidth: '100%', marginBottom: 16 }}
        />
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError onRetry={() => void query.refetch()} />
        ) : (
          <Table
            rowKey="id"
            dataSource={items}
            columns={[
              { title: 'Số văn bản', dataIndex: 'documentCode' },
              { title: 'Tiêu đề', dataIndex: 'title' },
              { title: 'Phiên bản', dataIndex: 'version', align: 'center' },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (value: string) => <StatusTag status={value} />,
              },
              { title: 'Cập nhật', dataIndex: 'updatedAt', render: formatDate },
              {
                title: 'Thao tác',
                render: (_, item) => (
                  <Button type="link" icon={<EyeOutlined />} onClick={() => setSelected(item)}>
                    Xem
                  </Button>
                ),
              },
            ]}
          />
        )}
      </SurfaceCard>
      <Drawer
        width={520}
        title="Thông tin văn bản"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Typography.Title level={4}>{selected.title}</Typography.Title>
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Số văn bản">{selected.documentCode}</Descriptions.Item>
              <Descriptions.Item label="Mã hồ sơ">{selected.applicationId}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <StatusTag status={selected.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Phiên bản">{selected.version}</Descriptions.Item>
              <Descriptions.Item label="Người ký">{selected.signedBy ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Ngày ký">{formatDate(selected.signedAt)}</Descriptions.Item>
              <Descriptions.Item label="Ngày ban hành">
                {formatDate(selected.issuedAt)}
              </Descriptions.Item>
            </Descriptions>
            <Typography.Text type="secondary">
              Chế độ chỉ đọc. Việc ban hành, thu hồi và lưu trữ thuộc quyền Văn thư – lưu trữ.
            </Typography.Text>
          </Space>
        )}
      </Drawer>
    </>
  );
}
