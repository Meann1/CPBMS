import { EditOutlined, EyeOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Input, Pagination, Select, Space, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import {
  CitizenEmpty,
  CitizenError,
  CitizenLoading,
  CitizenStatusTag,
} from '../components/CitizenCommon';
import { useApplications } from '../hooks';
import type { CitizenApplication } from '../types';
import { formatDateTime } from '../utils';

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Bản nháp' },
  { value: 'SUBMITTED', label: 'Đã nộp' },
  { value: 'SUPPLEMENT_REQUIRED', label: 'Cần bổ sung' },
  { value: 'UNDER_REVIEW', label: 'Đang xử lý' },
  { value: 'APPROVED', label: 'Đã phê duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
  { value: 'DECISION_ISSUED', label: 'Đã ban hành quyết định' },
  { value: 'ARCHIVED', label: 'Đã lưu trữ' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

export function MyApplicationsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '', page: 1, pageSize: 10 });
  const applications = useApplications(filters);

  const columns: ColumnsType<CitizenApplication> = [
    {
      title: 'Mã hồ sơ',
      dataIndex: 'code',
      key: 'code',
      width: 155,
      render: (code: string, application) => (
        <Link to={`/citizen/applications/${application.id}`}>{code}</Link>
      ),
    },
    {
      title: 'Chính sách',
      dataIndex: 'policyTitle',
      key: 'policyTitle',
      ellipsis: true,
      render: (title: string) => <Typography.Text strong>{title}</Typography.Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 190,
      render: (status: string) => <CitizenStatusTag status={status} />,
    },
    {
      title: 'Ngày nộp',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      width: 160,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: 'Cập nhật lần cuối',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 170,
      render: (value?: string) => formatDateTime(value),
    },
    {
      title: 'Thao tác',
      key: 'action',
      fixed: 'right',
      width: 190,
      render: (_, application) => (
        <Space size={4}>
          <Button type="link" icon={<EyeOutlined />}>
            <Link to={`/citizen/applications/${application.id}`}>Chi tiết</Link>
          </Button>
          {application.status === 'DRAFT' && (
            <Button type="link" icon={<EditOutlined />}>
              <Link to={`/citizen/applications/${application.id}/edit`}>Sửa</Link>
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const search = () => {
    setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Hồ sơ của tôi"
        subtitle="Theo dõi tiến độ, yêu cầu bổ sung và kết quả giải quyết hồ sơ."
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            <Link to="/citizen/applications/new">Nộp hồ sơ</Link>
          </Button>
        }
      />

      <SurfaceCard>
        <div className="citizen-filter-bar" role="search">
          <Input
            allowClear
            value={searchInput}
            prefix={<SearchOutlined />}
            placeholder="Tìm theo mã hồ sơ hoặc tên chính sách"
            aria-label="Từ khóa tìm hồ sơ"
            onChange={(event) => setSearchInput(event.target.value)}
            onPressEnter={search}
          />
          <Select
            allowClear
            showSearch
            value={filters.status || undefined}
            optionFilterProp="label"
            placeholder="Tất cả trạng thái"
            aria-label="Lọc trạng thái hồ sơ"
            options={STATUS_OPTIONS}
            onChange={(status) =>
              setFilters((current) => ({ ...current, status: status ?? '', page: 1 }))
            }
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={search}>
            Tìm kiếm
          </Button>
        </div>
      </SurfaceCard>

      {applications.isLoading && <CitizenLoading rows={8} />}
      {applications.isError && (
        <CitizenError error={applications.error} onRetry={() => void applications.refetch()} />
      )}
      {applications.data && (
        <SurfaceCard>
          {applications.data.items.length ? (
            <>
              <Table
                className="responsive-table"
                rowKey="id"
                columns={columns}
                dataSource={applications.data.items}
                pagination={false}
                scroll={{ x: 940 }}
              />
              {applications.data.total > filters.pageSize && (
                <div className="citizen-pagination">
                  <Pagination
                    responsive
                    current={filters.page}
                    pageSize={filters.pageSize}
                    total={applications.data.total}
                    showSizeChanger
                    showTotal={(total) => `Tổng ${total} hồ sơ`}
                    onChange={(page, pageSize) =>
                      setFilters((current) => ({ ...current, page, pageSize }))
                    }
                  />
                </div>
              )}
            </>
          ) : (
            <CitizenEmpty
              description="Không có dữ liệu."
              action={
                <Button type="primary">
                  <Link to="/citizen/applications/new">Nộp hồ sơ đầu tiên</Link>
                </Button>
              }
            />
          )}
        </SurfaceCard>
      )}
    </Space>
  );
}
