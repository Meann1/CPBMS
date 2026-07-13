import { ArrowLeftOutlined } from '@ant-design/icons';
import { Button, Card, Col, Flex, Row, Space, Statistic, Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'default',
  SUBMITTED: 'blue',
  PENDING_INTAKE_REVIEW: 'cyan',
  INTAKE_DRAFT: 'default',
  INTAKE_COMPLETE: 'geekblue',
  WAITING_FOR_ADDITIONAL_DOCUMENTS: 'gold',
  SUPPLEMENT_REQUIRED: 'gold',
  PENDING_REVIEW: 'processing',
  UNDER_REVIEW: 'processing',
  PENDING_HEAD_REVIEW: 'purple',
  PENDING_FINAL_APPROVAL: 'magenta',
  FINAL_APPROVED: 'green',
  APPROVED: 'green',
  SIGNED: 'green',
  DECISION_ISSUED: 'success',
  RESULT_PUBLISHED: 'success',
  ARCHIVED: 'default',
  REJECTED: 'error',
  CANCELLED: 'error',
  ACTIVE: 'success',
  INACTIVE: 'default',
  SUSPENDED: 'warning',
  TERMINATED: 'error',
  PUBLISHED: 'green',
  CONFIRMED: 'green',
  DISTRIBUTED: 'blue',
  ISSUED: 'green',
  RETRACTED: 'red',
  PROCESSING: 'processing',
  QUEUED: 'blue',
  RUNNING: 'processing',
  FAILED: 'error',
  CORRUPTED: 'error',
  LOCKED: 'error',
  PENDING_VERIFICATION: 'gold',
  HEALTHY: 'green',
  DEGRADED: 'gold',
  UNAVAILABLE: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã nộp',
  PENDING_INTAKE_REVIEW: 'Chờ tiếp nhận',
  INTAKE_DRAFT: 'Đang tiếp nhận',
  INTAKE_COMPLETE: 'Đã tiếp nhận',
  WAITING_FOR_ADDITIONAL_DOCUMENTS: 'Chờ bổ sung',
  SUPPLEMENT_REQUIRED: 'Chờ bổ sung',
  PENDING_REVIEW: 'Chờ thẩm định',
  UNDER_REVIEW: 'Đang xử lý',
  PENDING_HEAD_REVIEW: 'Chờ duyệt cấp phòng',
  PENDING_FINAL_APPROVAL: 'Chờ phê duyệt cuối',
  RETURNED_FOR_REREVIEW: 'Trả thẩm định lại',
  FINAL_APPROVED: 'Đã phê duyệt cuối',
  APPROVED: 'Đã phê duyệt',
  SIGNED: 'Đã ký số',
  DECISION_ISSUED: 'Đã ban hành quyết định',
  RESULT_PUBLISHED: 'Đã công bố kết quả',
  ARCHIVED: 'Đã lưu trữ',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  SUSPENDED: 'Tạm dừng',
  TERMINATED: 'Đã chấm dứt',
  PUBLISHED: 'Đã công khai',
  DEPRECATED: 'Ngừng sử dụng',
  POSTED: 'Đã nhập kho',
  COMPLETED: 'Hoàn tất',
  CONFIRMED: 'Đã xác nhận',
  DISTRIBUTED: 'Đã cấp phát',
  ISSUED: 'Đã ban hành',
  RETRACTED: 'Đã thu hồi',
  PROCESSING: 'Đang xử lý',
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang chạy',
  FAILED: 'Thất bại',
  CORRUPTED: 'Bị lỗi',
  LOCKED: 'Bị khóa',
  PENDING_VERIFICATION: 'Chờ xác minh',
  HEALTHY: 'Hoạt động tốt',
  DEGRADED: 'Suy giảm',
  UNAVAILABLE: 'Không khả dụng',
};

export function StatusTag({ status }: { status: string }) {
  return <Tag color={STATUS_COLORS[status] ?? 'blue'}>{STATUS_LABELS[status] ?? status}</Tag>;
}

export function PageTitle({
  title,
  subtitle,
  extra,
  back,
}: {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
  back?: boolean;
}) {
  const navigate = useNavigate();
  return (
    <Flex className="page-title" align="flex-start" justify="space-between" gap={16} wrap>
      <Space align="start">
        {back && (
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            aria-label="Quay lại"
            onClick={() => navigate(-1)}
          />
        )}
        <div>
          <Typography.Title level={2}>{title}</Typography.Title>
          {subtitle && <Typography.Paragraph type="secondary">{subtitle}</Typography.Paragraph>}
        </div>
      </Space>
      {extra}
    </Flex>
  );
}

export function MetricGrid({
  items,
}: {
  items: Array<{ title: string; value: string | number; suffix?: string; tone?: string }>;
}) {
  return (
    <Row gutter={[16, 16]}>
      {items.map((item) => (
        <Col xs={12} lg={6} key={item.title}>
          <Card className={`metric-card ${item.tone ?? ''}`} variant="borderless">
            <Statistic title={item.title} value={item.value} suffix={item.suffix} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}

export function SurfaceCard({
  title,
  extra,
  children,
  className = '',
}: {
  title?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`surface-card ${className}`} title={title} extra={extra} variant="borderless">
      {children}
    </Card>
  );
}
