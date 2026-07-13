import { useQuery } from '@tanstack/react-query';
import { Alert, Col, List, Row, Typography } from 'antd';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { MetricGrid, PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { managementApi, unwrapOne } from './api';

type Summary = {
  total?: number;
  pending?: number;
  completed?: number;
  rejected?: number;
  overdue?: number;
  recentActivities?: Array<{ id: string; title: string; timestamp: string }>;
  beneficiaryCount?: number;
  fundingBalance?: number;
  inventoryAvailable?: number;
};

export function ManagementDashboardPage() {
  const query = useQuery({ queryKey: ['management-dashboard'], queryFn: managementApi.dashboard });
  if (query.isLoading) return <PageLoading />;
  if (query.isError) return <PageError onRetry={() => void query.refetch()} />;
  const summary = unwrapOne<Summary>(query.data);
  return (
    <>
      <PageTitle
        title="Tổng quan công tác quản lý"
        subtitle="Theo dõi đối tượng hưởng, nguồn kinh phí và vật phẩm hỗ trợ trên cùng một màn hình."
      />
      <MetricGrid
        items={[
          {
            title: 'Đối tượng đang quản lý',
            value: summary.beneficiaryCount ?? summary.total ?? 0,
          },
          { title: 'Công việc chờ xử lý', value: summary.pending ?? 0, tone: 'warning' },
          { title: 'Nghiệp vụ hoàn tất', value: summary.completed ?? 0, tone: 'success' },
          {
            title: 'Cảnh báo quá hạn',
            value: summary.overdue ?? 0,
            tone: summary.overdue ? 'danger' : '',
          },
        ]}
      />
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <SurfaceCard title="Hoạt động gần đây">
            <List
              dataSource={summary.recentActivities ?? []}
              locale={{ emptyText: 'Chưa có hoạt động mới.' }}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    title={item.title}
                    description={new Date(item.timestamp).toLocaleString('vi-VN')}
                  />
                </List.Item>
              )}
            />
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Lưu ý vận hành">
            <Alert
              showIcon
              type="info"
              title="Dữ liệu mô phỏng"
              description="Mọi biến động nguồn lực, tồn kho và lịch sử hưởng được lưu trong trình duyệt để phục vụ trình diễn học thuật."
            />
            <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>
              Số dư kinh phí và số lượng khả dụng chỉ thay đổi sau khi nghiệp vụ tương ứng được xác
              nhận.
            </Typography.Paragraph>
          </SurfaceCard>
        </Col>
      </Row>
      <SurfaceCard title="Tình hình xử lý tổng hợp" className="dashboard-chart-card">
        <div
          style={{ width: '100%', height: 280 }}
          role="img"
          aria-label="Biểu đồ số lượng nghiệp vụ theo trạng thái"
        >
          <ResponsiveContainer>
            <BarChart
              data={[
                { name: 'Chờ xử lý', value: summary.pending ?? 0 },
                { name: 'Hoàn tất', value: summary.completed ?? 0 },
                { name: 'Từ chối', value: summary.rejected ?? 0 },
                { name: 'Quá hạn', value: summary.overdue ?? 0 },
              ]}
              margin={{ top: 12, right: 18, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Số lượng" fill="#1f6fb2" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SurfaceCard>
    </>
  );
}
