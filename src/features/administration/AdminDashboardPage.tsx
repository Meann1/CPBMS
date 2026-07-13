import { useQuery } from '@tanstack/react-query';
import { Alert, Col, List, Row, Space, Tag, Typography } from 'antd';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { MetricGrid, PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { administrationApi } from './api';
import { formatDateTime } from './labels';

export function AdminDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: ['administration', 'dashboard'],
    queryFn: administrationApi.dashboard,
  });

  if (dashboardQuery.isLoading) return <PageLoading />;
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return <PageError onRetry={() => void dashboardQuery.refetch()} />;
  }

  const summary = dashboardQuery.data;
  return (
    <>
      <PageTitle
        title="Tổng quan quản trị hệ thống"
        subtitle="Giám sát tài khoản, an toàn truy cập và hoạt động vận hành của hệ thống mô phỏng."
        extra={<Tag color="green">Hệ thống đang hoạt động</Tag>}
      />
      <MetricGrid
        items={[
          { title: 'Tổng tài khoản', value: summary.total },
          { title: 'Đang hoạt động', value: summary.completed, tone: 'success' },
          { title: 'Chờ xác minh', value: summary.pending, tone: 'warning' },
          { title: 'Bị khóa', value: summary.overdue, tone: summary.overdue ? 'danger' : '' },
        ]}
      />
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <SurfaceCard title="Hoạt động quản trị gần đây">
            <List
              dataSource={summary.recentActivities}
              locale={{ emptyText: 'Chưa có hoạt động quản trị mới.' }}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta title={item.title} description={formatDateTime(item.timestamp)} />
                </List.Item>
              )}
            />
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Trạng thái vận hành">
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <Alert
                showIcon
                type="info"
                title="Môi trường trình diễn học thuật"
                description="OCR, Email, SMS, sao lưu và chữ ký số đều được mô phỏng qua giao diện dịch vụ có thể thay thế."
              />
              <Typography.Text type="secondary">
                Nhật ký kiểm toán là dữ liệu chỉ đọc. Mỗi thay đổi quản trị được ghi nhận cùng người
                thực hiện và thời điểm.
              </Typography.Text>
            </Space>
          </SurfaceCard>
        </Col>
      </Row>
    </>
  );
}
