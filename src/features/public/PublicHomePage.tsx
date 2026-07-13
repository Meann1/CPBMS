import {
  BankOutlined,
  CheckCircleOutlined,
  FileSearchOutlined,
  LoginOutlined,
  MessageOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Col, Input, Modal, Row, Space, Tag, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../services/api/client';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import type { Policy } from '../../shared/types/domain';

type PolicyResponse = { items?: Policy[]; data?: Policy[] } | Policy[];

export function PublicHomePage() {
  const [keyword, setKeyword] = useState('');
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);
  const policyQuery = useQuery({
    queryKey: ['public-policies'],
    queryFn: async () =>
      (await apiClient.get<PolicyResponse>('/policies', { params: { published: true } })).data,
  });
  const policies = useMemo(() => {
    const data = policyQuery.data;
    const items: Policy[] = Array.isArray(data) ? data : (data?.items ?? data?.data ?? []);
    const normalized = keyword.trim().toLocaleLowerCase('vi');
    return items.filter((policy) =>
      [policy.name, policy.code, policy.category, policy.description]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('vi')
        .includes(normalized),
    );
  }, [keyword, policyQuery.data]);

  return (
    <div>
      <header className="public-header">
        <Space size={10}>
          <BankOutlined style={{ color: '#06244b', fontSize: 24 }} />
          <Typography.Text strong style={{ color: '#06244b', fontSize: 16 }}>
            Cổng an sinh xã hội cấp xã
          </Typography.Text>
        </Space>
        <Space className="desktop-nav">
          <Button type="text" href="#policies">
            Tra cứu chính sách
          </Button>
          <Button type="text" href="#services">
            Dịch vụ trực tuyến
          </Button>
          <Link to="/auth/login">
            <Button type="primary" icon={<LoginOutlined />}>
              Đăng nhập
            </Button>
          </Link>
        </Space>
      </header>

      <main>
        <section className="public-hero">
          <div>
            <Tag color="cyan" style={{ marginBottom: 20 }}>
              BẢN TRÌNH DIỄN HỌC THUẬT
            </Tag>
            <Typography.Title level={1}>Chính sách đến đúng người, đúng lúc</Typography.Title>
            <Typography.Paragraph>
              Một cổng thống nhất để người dân tra cứu, nộp hồ sơ, bổ sung giấy tờ và theo dõi kết
              quả; mọi bước xử lý đều minh bạch theo thẩm quyền.
            </Typography.Paragraph>
            <Space size="middle" wrap style={{ marginTop: 18 }}>
              <Link to="/auth/register">
                <Button type="primary" size="large" ghost>
                  Tạo tài khoản công dân
                </Button>
              </Link>
              <Link to="/auth/login">
                <Button size="large">Theo dõi hồ sơ</Button>
              </Link>
            </Space>
          </div>
          <div className="hero-panel">
            <Typography.Title level={3} style={{ color: 'white', marginTop: 0 }}>
              Tra cứu nhanh chính sách
            </Typography.Title>
            <Typography.Paragraph style={{ color: 'rgba(255,255,255,.72)' }}>
              Tìm theo tên chính sách, nhóm đối tượng hoặc mã chính sách.
            </Typography.Paragraph>
            <Input.Search
              size="large"
              allowClear
              placeholder="Ví dụ: bảo trợ xã hội, người cao tuổi..."
              enterButton="Tìm kiếm"
              onSearch={setKeyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
            <Space direction="vertical" size={12} style={{ marginTop: 24 }}>
              <span>
                <CheckCircleOutlined /> &nbsp; Chỉ hiển thị chính sách đang có hiệu lực, đã công
                khai
              </span>
              <span>
                <CheckCircleOutlined /> &nbsp; Kiểm tra điều kiện chỉ mang tính sơ bộ
              </span>
              <span>
                <CheckCircleOutlined /> &nbsp; Không kết nối VNeID hoặc hệ thống Chính phủ
              </span>
            </Space>
          </div>
        </section>

        <section className="public-section" id="services">
          <Typography.Title level={2}>Dịch vụ dành cho người dân</Typography.Title>
          <Typography.Paragraph type="secondary">
            Các thao tác chính được thực hiện hoàn toàn trên Mock API để minh họa quy trình.
          </Typography.Paragraph>
          <Row gutter={[18, 18]} style={{ marginTop: 24 }}>
            {[
              {
                icon: <FileSearchOutlined />,
                title: 'Tra cứu và kiểm tra điều kiện',
                text: 'Xem căn cứ, phạm vi áp dụng và giấy tờ cần chuẩn bị.',
              },
              {
                icon: <SafetyCertificateOutlined />,
                title: 'Nộp và theo dõi hồ sơ',
                text: 'Nhận mã hồ sơ, theo dõi từng giai đoạn và lịch sử xử lý.',
              },
              {
                icon: <MessageOutlined />,
                title: 'Thông báo và hỗ trợ',
                text: 'Bổ sung giấy tờ, nhận kết quả và gửi phản ánh trực tuyến.',
              },
            ].map((item) => (
              <Col xs={24} md={8} key={item.title}>
                <Card className="surface-card" variant="borderless" style={{ height: '100%' }}>
                  <div style={{ color: '#0d477f', fontSize: 30 }}>{item.icon}</div>
                  <Typography.Title level={4}>{item.title}</Typography.Title>
                  <Typography.Paragraph type="secondary">{item.text}</Typography.Paragraph>
                </Card>
              </Col>
            ))}
          </Row>
        </section>

        <section className="public-section" id="policies" style={{ paddingTop: 0 }}>
          <Space style={{ width: '100%', justifyContent: 'space-between' }} align="end" wrap>
            <div>
              <Typography.Title level={2}>Chính sách đang công khai</Typography.Title>
              <Typography.Paragraph type="secondary">
                Danh sách được lấy qua cùng lớp API dùng cho cổng công dân.
              </Typography.Paragraph>
            </div>
            <Input.Search
              allowClear
              placeholder="Lọc danh sách chính sách"
              style={{ width: 300 }}
              onSearch={setKeyword}
            />
          </Space>
          <div style={{ marginTop: 24 }}>
            {policyQuery.isLoading ? (
              <PageLoading />
            ) : policyQuery.isError ? (
              <PageError onRetry={() => void policyQuery.refetch()} />
            ) : policies.length === 0 ? (
              <PageEmpty />
            ) : (
              <Row gutter={[18, 18]}>
                {policies.slice(0, 6).map((policy) => (
                  <Col xs={24} md={12} lg={8} key={policy.id}>
                    <Card
                      className="surface-card"
                      variant="borderless"
                      style={{ height: '100%' }}
                      actions={[
                        <Button type="link" key="detail" onClick={() => setSelectedPolicy(policy)}>
                          Xem chi tiết <RightOutlined />
                        </Button>,
                      ]}
                    >
                      <Space direction="vertical" size={10}>
                        <Space wrap>
                          <Tag color="blue">{policy.category}</Tag>
                          <Tag color="green">Đang hiệu lực</Tag>
                        </Space>
                        <Typography.Title level={4} style={{ margin: 0 }}>
                          {policy.name}
                        </Typography.Title>
                        <Typography.Text type="secondary">{policy.code}</Typography.Text>
                        <Typography.Paragraph ellipsis={{ rows: 3 }}>
                          {policy.description}
                        </Typography.Paragraph>
                      </Space>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>
        </section>
      </main>

      <footer
        style={{ padding: '28px 5vw', color: 'rgba(255,255,255,.72)', background: '#06244b' }}
      >
        <Space align="start" size={12}>
          <BankOutlined style={{ fontSize: 22 }} />
          <div>
            <strong style={{ color: 'white' }}>Cổng an sinh xã hội cấp xã</strong>
            <div>Hệ thống trình diễn độc lập, không dùng cho hồ sơ thật.</div>
          </div>
        </Space>
      </footer>

      <Modal
        open={Boolean(selectedPolicy)}
        title={selectedPolicy?.name}
        onCancel={() => setSelectedPolicy(null)}
        footer={
          <Space>
            <Button onClick={() => setSelectedPolicy(null)}>Đóng</Button>
            <Link to="/auth/login">
              <Button type="primary">Kiểm tra điều kiện</Button>
            </Link>
          </Space>
        }
      >
        <Space direction="vertical" size={14}>
          <Space wrap>
            <Tag color="blue">{selectedPolicy?.code}</Tag>
            <Tag color="green">{selectedPolicy?.category}</Tag>
          </Space>
          <Typography.Paragraph>{selectedPolicy?.description}</Typography.Paragraph>
          <Typography.Text strong>Căn cứ pháp lý</Typography.Text>
          <Typography.Paragraph>
            {selectedPolicy?.legalBasis ?? 'Văn bản hướng dẫn hiện hành của chương trình.'}
          </Typography.Paragraph>
        </Space>
      </Modal>
    </div>
  );
}
