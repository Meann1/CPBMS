import { SearchOutlined } from '@ant-design/icons';
import { Button, Col, Input, Pagination, Row, Select, Space, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import {
  CitizenEmpty,
  CitizenError,
  CitizenLoading,
  PolicySummaryCard,
} from '../components/CitizenCommon';
import { usePolicies } from '../hooks';

const DEFAULT_CATEGORIES = [
  { value: 'NCC', label: 'Người có công' },
  { value: 'BTXH', label: 'Bảo trợ xã hội' },
  { value: 'OTHER', label: 'Chính sách khác' },
];

export function PolicyListPage() {
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({ search: '', category: '', page: 1, pageSize: 9 });
  const policies = usePolicies(filters);
  const categories = useMemo(
    () =>
      Array.from(
        new Map(
          [
            ...DEFAULT_CATEGORIES,
            ...(policies.data?.items.map((policy) => ({
              value: policy.categoryCode ?? policy.category,
              label: policy.category,
            })) ?? []),
          ].map((option) => [option.value, option]),
        ).values(),
      ),
    [policies.data?.items],
  );

  const submitSearch = () => {
    setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Tra cứu chính sách"
        subtitle="Tìm hiểu chính sách đang công khai, điều kiện hưởng và hồ sơ cần chuẩn bị."
      />

      <SurfaceCard>
        <div className="citizen-filter-bar" role="search">
          <Input
            allowClear
            value={searchInput}
            prefix={<SearchOutlined />}
            placeholder="Nhập tên hoặc mã chính sách"
            aria-label="Từ khóa tra cứu chính sách"
            onChange={(event) => setSearchInput(event.target.value)}
            onPressEnter={submitSearch}
          />
          <Select
            allowClear
            value={filters.category || undefined}
            placeholder="Tất cả nhóm chính sách"
            aria-label="Nhóm chính sách"
            options={categories}
            onChange={(category) =>
              setFilters((current) => ({ ...current, category: category ?? '', page: 1 }))
            }
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={submitSearch}>
            Tìm kiếm
          </Button>
        </div>
      </SurfaceCard>

      {policies.isLoading && <CitizenLoading rows={8} />}
      {policies.isError && (
        <CitizenError error={policies.error} onRetry={() => void policies.refetch()} />
      )}
      {policies.data && (
        <>
          <Typography.Text type="secondary">
            Tìm thấy {policies.data.total} chính sách công khai.
          </Typography.Text>
          {policies.data.items.length ? (
            <Row gutter={[16, 16]}>
              {policies.data.items.map((policy) => (
                <Col xs={24} md={12} xl={8} key={policy.id}>
                  <PolicySummaryCard policy={policy} />
                </Col>
              ))}
            </Row>
          ) : (
            <SurfaceCard>
              <CitizenEmpty description="Không có dữ liệu." />
            </SurfaceCard>
          )}
          {policies.data.total > filters.pageSize && (
            <Pagination
              responsive
              current={filters.page}
              pageSize={filters.pageSize}
              total={policies.data.total}
              showSizeChanger
              showTotal={(total) => `Tổng ${total} chính sách`}
              onChange={(page, pageSize) =>
                setFilters((current) => ({ ...current, page, pageSize }))
              }
            />
          )}
        </>
      )}
    </Space>
  );
}
