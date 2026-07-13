import { EyeOutlined, ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Descriptions, Flex, Input, Table, Tag, Typography } from 'antd';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import type { AuditLog } from '../../shared/types/domain';
import { administrationApi } from './api';
import { formatDateTime, roleLabels } from './labels';

const severityLabels: Record<AuditLog['severity'], string> = {
  INFO: 'Thông tin',
  WARNING: 'Cảnh báo',
  CRITICAL: 'Nghiêm trọng',
};

function SeverityTag({ severity }: { severity: AuditLog['severity'] }) {
  return (
    <Tag color={severity === 'INFO' ? 'blue' : severity === 'WARNING' ? 'gold' : 'red'}>
      {severityLabels[severity]}
    </Tag>
  );
}

export function AuditLogsPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['administration', 'audit-logs', queryText, page],
    queryFn: () => administrationApi.auditLogs({ q: queryText || undefined, page, pageSize: 12 }),
  });

  return (
    <>
      <PageTitle
        title="Nhật ký hệ thống"
        subtitle="Theo dõi hành động, chủ thể và đối tượng tác động phục vụ kiểm tra, truy vết."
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
        title="Nhật ký kiểm toán là dữ liệu chỉ đọc"
        description="Không cho phép sửa hoặc xóa bản ghi; đây là nguyên tắc bảo toàn dấu vết của hệ thống."
        style={{ marginBottom: 16 }}
      />
      <SurfaceCard>
        <Flex gap={12} wrap style={{ marginBottom: 16 }}>
          <Input.Search
            aria-label="Tìm kiếm nhật ký"
            value={searchText}
            allowClear
            placeholder="Hành động, người thực hiện, nội dung"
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
          <PageError onRetry={() => void query.refetch()} />
        ) : query.data?.data.length === 0 ? (
          <PageEmpty description="Không có bản ghi nhật ký phù hợp." />
        ) : (
          <Table<AuditLog>
            rowKey="id"
            dataSource={query.data?.data}
            scroll={{ x: 980 }}
            columns={[
              { title: 'Thời gian', dataIndex: 'timestamp', width: 160, render: formatDateTime },
              { title: 'Người thực hiện', dataIndex: 'actorName' },
              {
                title: 'Hành động',
                dataIndex: 'action',
                render: (action: string) => <Typography.Text code>{action}</Typography.Text>,
              },
              { title: 'Đối tượng', render: (_, item) => `${item.entityType} · ${item.entityId}` },
              {
                title: 'Mức độ',
                dataIndex: 'severity',
                width: 120,
                render: (severity: AuditLog['severity']) => <SeverityTag severity={severity} />,
              },
              {
                title: 'Thao tác',
                key: 'action-link',
                fixed: 'right',
                width: 100,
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
              total: query.data?.pagination.total,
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
  const query = useQuery({
    queryKey: ['administration', 'audit-log', auditId],
    queryFn: () => administrationApi.auditLog(auditId),
    enabled: Boolean(auditId),
  });

  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;
  const log = query.data;

  return (
    <>
      <PageTitle
        back
        title="Chi tiết nhật ký"
        subtitle={`Mã bản ghi ${log.id}`}
        extra={<SeverityTag severity={log.severity} />}
      />
      <SurfaceCard>
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Thời gian">{formatDateTime(log.timestamp)}</Descriptions.Item>
          <Descriptions.Item label="Hành động">
            <Typography.Text code>{log.action}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label="Người thực hiện">{log.actorName}</Descriptions.Item>
          <Descriptions.Item label="Vai trò">{roleLabels[log.actorRole]}</Descriptions.Item>
          <Descriptions.Item label="Mã người dùng">{log.actorId}</Descriptions.Item>
          <Descriptions.Item label="Đối tượng">{log.entityType}</Descriptions.Item>
          <Descriptions.Item label="Mã đối tượng">{log.entityId}</Descriptions.Item>
          <Descriptions.Item label="Mức độ">
            <SeverityTag severity={log.severity} />
          </Descriptions.Item>
          <Descriptions.Item label="Nội dung" span={2}>
            {log.summary}
          </Descriptions.Item>
        </Descriptions>
      </SurfaceCard>
      <Alert
        type="warning"
        showIcon
        title="Bản ghi được bảo toàn"
        description="Hệ thống không cung cấp thao tác sửa hoặc xóa nhật ký kiểm toán."
        style={{ marginTop: 16 }}
      />
    </>
  );
}
