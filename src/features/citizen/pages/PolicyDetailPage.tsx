import {
  CalendarOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import { Alert, Button, Col, Descriptions, Divider, List, Row, Space, Tag, Typography } from 'antd';
import { Link, useParams } from 'react-router-dom';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { CitizenEmpty, CitizenError, CitizenLoading } from '../components/CitizenCommon';
import { usePolicy } from '../hooks';
import { formatDate } from '../utils';

export function PolicyDetailPage() {
  const { id } = useParams();
  const policy = usePolicy(id);

  if (!id) return <CitizenEmpty description="Không xác định được chính sách." />;
  if (policy.isLoading) return <CitizenLoading rows={10} />;
  if (policy.isError) {
    return <CitizenError error={policy.error} onRetry={() => void policy.refetch()} />;
  }
  if (!policy.data) return <CitizenEmpty description="Không có dữ liệu." />;

  const item = policy.data;
  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        back
        title={item.title}
        subtitle={`${item.code} · ${item.category}`}
        extra={
          <Space wrap>
            <Button>
              <Link to={`/citizen/eligibility?policyId=${item.id}`}>Kiểm tra điều kiện</Link>
            </Button>
            <Button type="primary">
              <Link to={`/citizen/applications/new?policyId=${item.id}`}>Nộp hồ sơ</Link>
            </Button>
          </Space>
        }
      />

      <Alert
        showIcon
        type="info"
        title="Thông tin chính sách công khai"
        description="Kết quả kiểm tra trực tuyến chỉ mang tính tham khảo. Hồ sơ chính thức sẽ được cơ quan có thẩm quyền thẩm định."
      />

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={16}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            <SurfaceCard title="Nội dung chính sách">
              <Typography.Paragraph style={{ whiteSpace: 'pre-line' }}>
                {item.description || item.summary || 'Nội dung đang được cập nhật.'}
              </Typography.Paragraph>
              {item.benefit && (
                <>
                  <Divider />
                  <Typography.Title level={5}>Mức hỗ trợ</Typography.Title>
                  <Typography.Paragraph>{item.benefit}</Typography.Paragraph>
                </>
              )}
            </SurfaceCard>

            <SurfaceCard title="Điều kiện hưởng">
              {item.eligibilityConditions.length ? (
                <List
                  dataSource={item.eligibilityConditions}
                  renderItem={(condition) => (
                    <List.Item>
                      <List.Item.Meta
                        avatar={<CheckCircleOutlined style={{ color: '#2e8b65' }} />}
                        description={condition}
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <CitizenEmpty description="Chưa có thông tin điều kiện công khai." />
              )}
            </SurfaceCard>

            <SurfaceCard title="Hồ sơ cần chuẩn bị">
              {item.requiredDocuments.length ? (
                <List
                  dataSource={item.requiredDocuments}
                  renderItem={(document) => (
                    <List.Item>
                      <List.Item.Meta avatar={<FileProtectOutlined />} description={document} />
                    </List.Item>
                  )}
                />
              ) : (
                <CitizenEmpty description="Chưa có danh mục giấy tờ bắt buộc." />
              )}
            </SurfaceCard>
          </Space>
        </Col>

        <Col xs={24} lg={8}>
          <SurfaceCard title="Thông tin áp dụng">
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Trạng thái">
                <Tag color="green">Đang công khai</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Đối tượng">
                <Space size={6}>
                  <CheckCircleOutlined /> {item.targetGroup}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian hiệu lực">
                <Space size={6}>
                  <CalendarOutlined /> {formatDate(item.effectiveFrom)} –{' '}
                  {formatDate(item.effectiveTo)}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Địa bàn">
                <Space size={6}>
                  <EnvironmentOutlined /> {item.area ?? 'Theo phạm vi chính sách'}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian xử lý">
                {item.processingDays ? `${item.processingDays} ngày làm việc` : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Căn cứ pháp lý">{item.legalBasis ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Liên hệ">{item.contact ?? '—'}</Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
      </Row>
    </Space>
  );
}
