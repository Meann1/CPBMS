import { useQuery } from '@tanstack/react-query';
import { Alert, Col, Descriptions, List, Row, Space, Tag, Typography } from 'antd';
import { backendErrorDescription } from '../../services/api/backendContracts';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { MetricGrid, PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { administrationApi } from './api';
import { formatDateTime } from './labels';

export function AdminDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: ['administration', 'dashboard', 'real'],
    queryFn: administrationApi.dashboard,
  });

  if (dashboardQuery.isLoading) return <PageLoading />;
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <PageError
        description={backendErrorDescription(dashboardQuery.error)}
        onRetry={() => void dashboardQuery.refetch()}
      />
    );
  }

  const dashboard = dashboardQuery.data;
  const { accounts, operational } = dashboard;
  return (
    <>
      <PageTitle
        title="Tổng quan quản trị hệ thống"
        subtitle="Số liệu tài khoản và trạng thái vận hành được đọc trực tiếp từ Backend."
        extra={
          <Tag color={operational.status === 'UP' ? 'green' : 'red'}>
            {operational.status === 'UP' ? 'Backend đang hoạt động' : operational.status}
          </Tag>
        }
      />
      <MetricGrid
        items={[
          { title: 'Tổng tài khoản', value: accounts.total },
          { title: 'Tài khoản hoạt động', value: accounts.active, tone: 'success' },
          { title: 'Chờ xác minh', value: accounts.pendingVerification, tone: 'warning' },
          { title: 'Tài khoản bị khóa', value: accounts.locked, tone: accounts.locked ? 'danger' : '' },
          { title: 'Tài khoản bị cấm', value: accounts.banned, tone: accounts.banned ? 'danger' : '' },
          {
            title: 'Khóa tạm thời',
            value: accounts.tempLocked,
            tone: accounts.tempLocked ? 'warning' : '',
          },
        ]}
      />
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <SurfaceCard title="Hoạt động hệ thống gần đây">
            <List
              dataSource={dashboard.recentActivities}
              locale={{ emptyText: 'Chưa có hoạt động hệ thống gần đây.' }}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    title={
                      <Space wrap>
                        <Typography.Text code>{item.action}</Typography.Text>
                        <Typography.Text>{item.actorName || 'Hệ thống'}</Typography.Text>
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size={2}>
                        <Typography.Text type="secondary">
                          {item.entityType}
                          {item.entityId ? ` · ${item.entityId}` : ''}
                          {' · '}
                          {formatDateTime(item.createdAt)}
                        </Typography.Text>
                        {item.detail && <Typography.Text>{item.detail}</Typography.Text>}
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={9}>
          <SurfaceCard title="Trạng thái vận hành Backend">
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              <Descriptions bordered size="small" column={1}>
                <Descriptions.Item label="Môi trường">
                  {operational.environment || '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Phiên bản">
                  {operational.version || '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Thời gian máy chủ">
                  {formatDateTime(operational.serverTime)}
                </Descriptions.Item>
                <Descriptions.Item label="Khởi động lúc">
                  {formatDateTime(operational.startedAt)}
                </Descriptions.Item>
              </Descriptions>
              <Alert
                showIcon
                type="info"
                title="Dịch vụ mô phỏng"
                description={
                  operational.simulatedServices.length ? (
                    <Space size={[4, 6]} wrap>
                      {operational.simulatedServices.map((service) => (
                        <Tag key={service}>{service} · mô phỏng</Tag>
                      ))}
                    </Space>
                  ) : (
                    'Backend không báo cáo dịch vụ mô phỏng.'
                  )
                }
              />
            </Space>
          </SurfaceCard>
        </Col>
      </Row>
    </>
  );
}
