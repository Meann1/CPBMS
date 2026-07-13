import { BellOutlined, FileAddOutlined, MessageOutlined, SearchOutlined } from '@ant-design/icons';
import { Badge, Button, Col, List, Row, Space, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { MetricGrid, PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import {
  ApplicationSummaryCard,
  CitizenEmpty,
  CitizenError,
  CitizenLoading,
  PolicySummaryCard,
} from '../components/CitizenCommon';
import { useCitizenDashboard } from '../hooks';
import { formatDateTime } from '../utils';

export function CitizenDashboardPage() {
  const dashboard = useCitizenDashboard();

  if (dashboard.isLoading) return <CitizenLoading rows={8} />;
  if (dashboard.isError) {
    return <CitizenError error={dashboard.error} onRetry={() => void dashboard.refetch()} />;
  }

  const data = dashboard.data;
  if (!data) return <CitizenEmpty />;

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Xin chào, Công dân"
        subtitle="Theo dõi hồ sơ và tiếp cận các chính sách an sinh tại xã."
        extra={
          <Button type="primary" icon={<FileAddOutlined />}>
            <Link to="/citizen/applications/new">Nộp hồ sơ mới</Link>
          </Button>
        }
      />

      <MetricGrid
        items={[
          { title: 'Tổng hồ sơ', value: data.totalApplications },
          { title: 'Đang xử lý', value: data.processingApplications },
          {
            title: 'Cần bổ sung',
            value: data.supplementApplications,
            tone: data.supplementApplications ? 'warning' : undefined,
          },
          { title: 'Đã hoàn tất', value: data.completedApplications, tone: 'success' },
        ]}
      />

      <SurfaceCard title="Thao tác nhanh">
        <Space wrap size="middle">
          <Button icon={<SearchOutlined />}>
            <Link to="/citizen/policies">Tra cứu chính sách</Link>
          </Button>
          <Button icon={<FileAddOutlined />}>
            <Link to="/citizen/eligibility">Kiểm tra điều kiện</Link>
          </Button>
          <Badge count={data.unreadNotifications} size="small">
            <Button icon={<BellOutlined />}>
              <Link to="/citizen/notifications">Thông báo</Link>
            </Button>
          </Badge>
          <Button icon={<MessageOutlined />}>
            <Link to="/citizen/chatbot">Trợ lý chính sách</Link>
          </Button>
        </Space>
      </SurfaceCard>

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={15}>
          <SurfaceCard
            title="Hồ sơ gần đây"
            extra={<Link to="/citizen/applications">Xem tất cả</Link>}
          >
            {data.recentApplications.length ? (
              <Row gutter={[12, 12]}>
                {data.recentApplications.slice(0, 4).map((application) => (
                  <Col xs={24} md={12} key={application.id}>
                    <ApplicationSummaryCard application={application} />
                  </Col>
                ))}
              </Row>
            ) : (
              <CitizenEmpty
                description="Bạn chưa có hồ sơ nào."
                action={
                  <Button type="primary">
                    <Link to="/citizen/applications/new">Nộp hồ sơ đầu tiên</Link>
                  </Button>
                }
              />
            )}
          </SurfaceCard>
        </Col>
        <Col xs={24} xl={9}>
          <SurfaceCard
            title="Thông báo mới"
            extra={<Link to="/citizen/notifications">Xem tất cả</Link>}
          >
            {data.recentNotifications.length ? (
              <List
                dataSource={data.recentNotifications.slice(0, 5)}
                renderItem={(notification) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={<Badge status={notification.read ? 'default' : 'processing'} />}
                      title={
                        <Typography.Text strong={!notification.read}>
                          {notification.title}
                        </Typography.Text>
                      }
                      description={
                        <Space direction="vertical" size={2}>
                          <Typography.Text type="secondary" ellipsis>
                            {notification.content}
                          </Typography.Text>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {formatDateTime(notification.createdAt)}
                          </Typography.Text>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <CitizenEmpty description="Bạn chưa có thông báo mới." />
            )}
          </SurfaceCard>
        </Col>
      </Row>

      {data.recommendedPolicies.length > 0 && (
        <section aria-labelledby="recommended-policy-title">
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Typography.Title id="recommended-policy-title" level={3} style={{ margin: 0 }}>
                Chính sách gợi ý
              </Typography.Title>
              <Link to="/citizen/policies">Xem tất cả</Link>
            </Space>
            <Row gutter={[16, 16]}>
              {data.recommendedPolicies.slice(0, 3).map((policy) => (
                <Col xs={24} lg={8} key={policy.id}>
                  <PolicySummaryCard policy={policy} />
                </Col>
              ))}
            </Row>
          </Space>
        </section>
      )}
    </Space>
  );
}
