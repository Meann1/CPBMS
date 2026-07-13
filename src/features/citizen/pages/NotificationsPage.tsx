import { BellOutlined, CheckOutlined } from '@ant-design/icons';
import {
  Alert,
  Badge,
  Button,
  List,
  message,
  Pagination,
  Segmented,
  Space,
  Typography,
} from 'antd';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { CitizenEmpty, CitizenError, CitizenLoading } from '../components/CitizenCommon';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '../hooks';
import { formatDateTime, getCitizenApiError } from '../utils';

type NotificationFilter = 'ALL' | 'UNREAD' | 'READ';

export function NotificationsPage() {
  const [filter, setFilter] = useState<NotificationFilter>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const read = filter === 'ALL' ? undefined : filter === 'READ';
  const notifications = useNotifications({ read, page, pageSize });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const readOne = async (id: string) => {
    try {
      await markRead.mutateAsync(id);
    } catch (error) {
      message.error(getCitizenApiError(error));
    }
  };

  const readAll = async () => {
    try {
      await markAllRead.mutateAsync();
      message.success('Đã đánh dấu tất cả thông báo là đã đọc.');
    } catch (error) {
      message.error(getCitizenApiError(error));
    }
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Trung tâm thông báo"
        subtitle="Cập nhật yêu cầu bổ sung, tiến độ xử lý và kết quả hồ sơ."
        extra={
          <Button
            icon={<CheckOutlined />}
            loading={markAllRead.isPending}
            disabled={
              markAllRead.isPending || !notifications.data?.items.some((item) => !item.read)
            }
            onClick={() => void readAll()}
          >
            Đánh dấu tất cả đã đọc
          </Button>
        }
      />

      {(markRead.isError || markAllRead.isError) && (
        <Alert
          showIcon
          type="error"
          title="Không thể cập nhật thông báo"
          description={getCitizenApiError(markRead.error ?? markAllRead.error)}
        />
      )}

      <SurfaceCard>
        <Space direction="vertical" size={18} style={{ width: '100%' }}>
          <Segmented
            value={filter}
            options={[
              { label: 'Tất cả', value: 'ALL' },
              { label: 'Chưa đọc', value: 'UNREAD' },
              { label: 'Đã đọc', value: 'READ' },
            ]}
            onChange={(value) => {
              setFilter(value as NotificationFilter);
              setPage(1);
            }}
          />

          {notifications.isLoading && <CitizenLoading rows={7} />}
          {notifications.isError && (
            <CitizenError
              error={notifications.error}
              onRetry={() => void notifications.refetch()}
            />
          )}
          {notifications.data &&
            (notifications.data.items.length ? (
              <>
                <List
                  itemLayout="horizontal"
                  dataSource={notifications.data.items}
                  renderItem={(notification) => (
                    <List.Item
                      className={notification.read ? '' : 'citizen-notification-unread'}
                      actions={[
                        notification.applicationId ? (
                          <Link
                            key="application"
                            to={`/citizen/applications/${notification.applicationId}`}
                            onClick={() => {
                              if (!notification.read) void readOne(notification.id);
                            }}
                          >
                            Xem hồ sơ
                          </Link>
                        ) : null,
                        !notification.read ? (
                          <Button
                            key="read"
                            type="link"
                            loading={markRead.isPending && markRead.variables === notification.id}
                            onClick={() => void readOne(notification.id)}
                          >
                            Đánh dấu đã đọc
                          </Button>
                        ) : null,
                      ].filter(Boolean)}
                    >
                      <List.Item.Meta
                        avatar={
                          <Badge dot={!notification.read}>
                            <BellOutlined className="citizen-notification-icon" />
                          </Badge>
                        }
                        title={
                          <Space wrap>
                            <Typography.Text strong={!notification.read}>
                              {notification.title}
                            </Typography.Text>
                            {!notification.read && <Badge status="processing" text="Mới" />}
                          </Space>
                        }
                        description={
                          <Space direction="vertical" size={4}>
                            <Typography.Text>{notification.content}</Typography.Text>
                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                              {formatDateTime(notification.createdAt)}
                            </Typography.Text>
                          </Space>
                        }
                      />
                    </List.Item>
                  )}
                />
                {notifications.data.total > pageSize && (
                  <Pagination
                    responsive
                    current={page}
                    pageSize={pageSize}
                    total={notifications.data.total}
                    showTotal={(total) => `Tổng ${total} thông báo`}
                    onChange={setPage}
                  />
                )}
              </>
            ) : (
              <CitizenEmpty description="Không có dữ liệu." />
            ))}
        </Space>
      </SurfaceCard>
    </Space>
  );
}
