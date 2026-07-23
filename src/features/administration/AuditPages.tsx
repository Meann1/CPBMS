import { EyeOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Flex, Input, Table, Tag, Typography } from 'antd';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { backendErrorDescription } from '../../services/api/backendContracts';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import { administrationApi } from './api';
import { formatDateTime } from './labels';
import type { AdminAuditLog, AuditSeverity } from './types';

const severityLabels: Record<string, string> = {
  INFO: 'Thông tin',
  WARNING: 'Cảnh báo',
  CRITICAL: 'Nghiêm trọng',
};

function SeverityTag({ severity }: { severity: AuditSeverity }) {
  return (
    <Tag color={severity === 'INFO' ? 'blue' : severity === 'WARNING' ? 'gold' : 'red'}>
      {severityLabels[severity] ?? severity}
    </Tag>
  );
}

function PlainAuditValue({ value }: { value: string | null }) {
  return (
    <Typography.Paragraph
      style={{ marginBottom: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
    >
      {value || '—'}
    </Typography.Paragraph>
  );
}

export function AuditLogsPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['administration', 'audit-logs', 'real', queryText, page],
    queryFn: () => administrationApi.auditLogs({ q: queryText || undefined, page, pageSize: 12 }),
  });

  return (
    <>
      <PageTitle
        title="Nhật ký hệ thống"
        subtitle="Bản ghi audit chỉ đọc từ Backend, tách biệt với lịch sử xử lý hồ sơ."
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Làm mới
          </Button>
        }
      />
      <Alert
        type="info"
        showIcon
        title="Nhật ký hệ thống là dữ liệu chỉ đọc"
        description="Không có thao tác sửa hoặc xóa bản ghi trên màn hình này."
        style={{ marginBottom: 16 }}
      />
      <SurfaceCard>
        <Flex gap={12} wrap style={{ marginBottom: 16 }}>
          <Input.Search
            aria-label="Tìm kiếm nhật ký"
            value={searchText}
            allowClear
            placeholder="Hành động, người thực hiện hoặc nội dung"
            onChange={(event) => setSearchText(event.target.value)}
            onSearch={() => {
              setPage(1);
              setQueryText(searchText.trim());
            }}
            style={{ maxWidth: 440 }}
          />
        </Flex>
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError
            description={backendErrorDescription(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : query.data?.items.length === 0 ? (
          <PageEmpty description="Không có bản ghi nhật ký phù hợp." />
        ) : (
          <Table<AdminAuditLog>
            rowKey="id"
            dataSource={query.data?.items}
            scroll={{ x: 980 }}
            columns={[
              {
                title: 'Thời gian',
                dataIndex: 'createdAt',
                width: 170,
                render: formatDateTime,
              },
              {
                title: 'Người thực hiện',
                dataIndex: 'actorName',
                render: (name: string | null) => name || 'Hệ thống',
              },
              {
                title: 'Hành động',
                dataIndex: 'action',
                render: (action: string) => <Typography.Text code>{action}</Typography.Text>,
              },
              {
                title: 'Đối tượng',
                render: (_, item) =>
                  `${item.entityType}${item.entityId ? ` · ${item.entityId}` : ''}`,
              },
              {
                title: 'Mức độ',
                dataIndex: 'severity',
                width: 120,
                render: (severity: AuditSeverity) => <SeverityTag severity={severity} />,
              },
              {
                title: 'Thao tác',
                key: 'action-link',
                fixed: 'right',
                width: 110,
                render: (_, item) => (
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => navigate(`/administration/audit-logs/${item.id}`)}
                  >
                    Chi tiết
                  </Button>
                ),
              },
            ]}
            pagination={{
              current: page,
              pageSize: 12,
              total: query.data?.total,
              showTotal: (total) => `Tổng ${total} bản ghi`,
              onChange: setPage,
            }}
          />
        )}
      </SurfaceCard>
    </>
  );
}

export function AuditLogDetailPage() {
  const { auditId = '' } = useParams();
  const parsedAuditId = Number(auditId);
  const validAuditId = Number.isInteger(parsedAuditId) && parsedAuditId > 0;
  const query = useQuery({
    queryKey: ['administration', 'audit-log', 'real', parsedAuditId],
    queryFn: () => administrationApi.auditLog(parsedAuditId),
    enabled: validAuditId,
  });

  if (!validAuditId) {
    return <PageError description="Mã nhật ký phải là một số nguyên dương." />;
  }
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) {
    return (
      <PageError
        description={backendErrorDescription(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const log = query.data;

  return (
    <>
      <PageTitle
        back
        title="Chi tiết nhật ký hệ thống"
        subtitle={`Mã bản ghi ${log.id}`}
        extra={<SeverityTag severity={log.severity} />}
      />
      <SurfaceCard>
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Thời gian">{formatDateTime(log.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="Hành động">
            <Typography.Text code>{log.action}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Người thực hiện">
            {log.actorName || 'Hệ thống'}
          </Descriptions.Item>
          <Descriptions.Item label="Vai trò hiện tại của người dùng">
            {log.actorRole || '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Mã người dùng">{log.userId || '—'}</Descriptions.Item>
          <Descriptions.Item label="Địa chỉ IP">{log.ipAddress || '—'}</Descriptions.Item>
          <Descriptions.Item label="Đối tượng">{log.entityType}</Descriptions.Item>
          <Descriptions.Item label="Mã đối tượng">{log.entityId || '—'}</Descriptions.Item>
          <Descriptions.Item label="Giá trị cũ" span={2}>
            <PlainAuditValue value={log.oldValue} />
          </Descriptions.Item>
          <Descriptions.Item label="Giá trị mới" span={2}>
            <PlainAuditValue value={log.newValue} />
          </Descriptions.Item>
        </Descriptions>
      </SurfaceCard>
      <Alert
        type="warning"
        showIcon
        title="Dữ liệu được hiển thị dưới dạng văn bản thuần"
        description="Nội dung giá trị cũ và mới không được diễn giải như HTML. Vai trò hiển thị là vai trò hiện tại, không phải vai trò được lưu tại thời điểm hành động."
        style={{ marginTop: 16 }}
      />
    </>
  );
}
