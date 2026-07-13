import { zodResolver } from '@hookform/resolvers/zod';
import {
  CloudDownloadOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Checkbox,
  Descriptions,
  Flex,
  Form,
  Modal,
  Progress,
  Radio,
  Select,
  Space,
  Table,
  Tag,
} from 'antd';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { PageEmpty, PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../shared/components/PageElements';
import type { BackupRecord } from '../../shared/types/domain';
import { administrationApi } from './api';
import { formatBytes, formatDateTime } from './labels';

const backupStatusLabels: Record<BackupRecord['status'], string> = {
  QUEUED: 'Đang chờ',
  RUNNING: 'Đang thực hiện',
  COMPLETED: 'Hoàn tất',
  FAILED: 'Thất bại',
  CORRUPTED: 'Không toàn vẹn',
};

function BackupStatusTag({ status }: { status: BackupRecord['status'] }) {
  const color =
    status === 'COMPLETED' ? 'green' : status === 'RUNNING' || status === 'QUEUED' ? 'blue' : 'red';
  return <Tag color={color}>{backupStatusLabels[status]}</Tag>;
}

const backupSchema = z.object({ type: z.enum(['FULL', 'PARTIAL']) });
type BackupValues = z.infer<typeof backupSchema>;

function CreateBackupModal({
  open,
  loading,
  onClose,
  onSubmit,
}: {
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (type: BackupRecord['type']) => void;
}) {
  const { control, handleSubmit } = useForm<BackupValues>({
    resolver: zodResolver(backupSchema),
    defaultValues: { type: 'FULL' },
  });
  const submit = handleSubmit(({ type }) => onSubmit(type));
  return (
    <Modal
      open={open}
      title="Tạo bản sao lưu"
      okText="Bắt đầu sao lưu"
      cancelText="Hủy"
      confirmLoading={loading}
      onCancel={onClose}
      onOk={() => void submit()}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        title="Sao lưu được mô phỏng"
        description="Bản sao lưu chỉ chứa dữ liệu trình diễn đã lưu trong trình duyệt, không có dữ liệu cá nhân thật."
        style={{ marginBottom: 16 }}
      />
      <form onSubmit={submit}>
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <Form.Item label="Phạm vi sao lưu" required>
              <Radio.Group {...field}>
                <Space direction="vertical">
                  <Radio value="FULL">Toàn bộ dữ liệu hệ thống</Radio>
                  <Radio value="PARTIAL">Dữ liệu nghiệp vụ thay đổi</Radio>
                </Space>
              </Radio.Group>
            </Form.Item>
          )}
        />
      </form>
    </Modal>
  );
}

export function BackupsPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const backupsQuery = useQuery({
    queryKey: ['administration', 'backups'],
    queryFn: administrationApi.backups,
  });
  const configurationQuery = useQuery({
    queryKey: ['administration', 'configuration'],
    queryFn: administrationApi.configuration,
  });
  const mutation = useMutation({
    mutationFn: administrationApi.createBackup,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['administration', 'backups'] });
      message.success('Sao lưu dữ liệu thành công.');
      setModalOpen(false);
    },
    onError: () =>
      message.error('Sao lưu thất bại. Vui lòng kiểm tra trạng thái hệ thống và thử lại.'),
  });

  if (backupsQuery.isLoading || configurationQuery.isLoading) return <PageLoading />;
  if (backupsQuery.isError || configurationQuery.isError) {
    return (
      <PageError
        onRetry={() => void Promise.all([backupsQuery.refetch(), configurationQuery.refetch()])}
      />
    );
  }

  const latest = backupsQuery.data?.[0];
  const scheduleLabels = { MANUAL: 'Thủ công', DAILY: 'Hằng ngày', WEEKLY: 'Hằng tuần' } as const;
  return (
    <>
      <PageTitle
        title="Sao lưu dữ liệu hệ thống"
        subtitle="Tạo bản sao lưu theo yêu cầu và theo dõi khả năng sẵn sàng khôi phục."
        extra={
          <Space wrap>
            <Button
              icon={<HistoryOutlined />}
              onClick={() => navigate('/administration/backup-history')}
            >
              Xem lịch sử
            </Button>
            <Button
              type="primary"
              icon={<CloudDownloadOutlined />}
              onClick={() => setModalOpen(true)}
            >
              Sao lưu ngay
            </Button>
          </Space>
        }
      />
      <SurfaceCard title="Thiết lập và lần sao lưu gần nhất">
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="Lịch sao lưu">
            {configurationQuery.data ? scheduleLabels[configurationQuery.data.backupSchedule] : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Mã bản sao gần nhất">
            {latest?.code ?? 'Chưa có'}
          </Descriptions.Item>
          <Descriptions.Item label="Thời điểm">
            {formatDateTime(latest?.createdAt)}
          </Descriptions.Item>
          <Descriptions.Item label="Trạng thái">
            {latest ? <BackupStatusTag status={latest.status} /> : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Loại">
            {latest?.type === 'FULL' ? 'Toàn bộ' : latest ? 'Một phần' : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Dung lượng">{formatBytes(latest?.sizeBytes)}</Descriptions.Item>
        </Descriptions>
      </SurfaceCard>
      <Alert
        showIcon
        type="warning"
        title="Khôi phục là thao tác có ảnh hưởng lớn"
        description="Chỉ bản sao lưu hoàn tất và toàn vẹn mới được chọn để khôi phục. Hệ thống yêu cầu xác nhận riêng trước khi thực hiện."
        style={{ marginTop: 16 }}
      />
      <CreateBackupModal
        open={modalOpen}
        loading={mutation.isPending}
        onClose={() => setModalOpen(false)}
        onSubmit={(type) => mutation.mutate(type)}
      />
    </>
  );
}

export function BackupHistoryPage() {
  const query = useQuery({
    queryKey: ['administration', 'backups'],
    queryFn: administrationApi.backups,
  });
  return (
    <>
      <PageTitle
        back
        title="Lịch sử sao lưu"
        subtitle="Danh sách các lần sao lưu dữ liệu và trạng thái toàn vẹn tương ứng."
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
      <SurfaceCard>
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError onRetry={() => void query.refetch()} />
        ) : query.data?.length === 0 ? (
          <PageEmpty description="Chưa có bản sao lưu nào." />
        ) : (
          <Table<BackupRecord>
            rowKey="id"
            dataSource={query.data}
            pagination={{ pageSize: 10, showTotal: (total) => `Tổng ${total} bản sao` }}
            scroll={{ x: 760 }}
            columns={[
              { title: 'Mã bản sao', dataIndex: 'code' },
              {
                title: 'Loại',
                dataIndex: 'type',
                render: (type: BackupRecord['type']) => (type === 'FULL' ? 'Toàn bộ' : 'Một phần'),
              },
              { title: 'Thời điểm tạo', dataIndex: 'createdAt', render: formatDateTime },
              { title: 'Hoàn tất', dataIndex: 'completedAt', render: formatDateTime },
              { title: 'Dung lượng', dataIndex: 'sizeBytes', render: formatBytes },
              {
                title: 'Trạng thái',
                dataIndex: 'status',
                render: (status: BackupRecord['status']) => <BackupStatusTag status={status} />,
              },
            ]}
          />
        )}
      </SurfaceCard>
    </>
  );
}

const restoreSchema = z.object({
  backupId: z.string().min(1, 'Vui lòng chọn bản sao lưu.'),
  confirmed: z.literal(true, { message: 'Bạn phải xác nhận đã hiểu ảnh hưởng của thao tác.' }),
});
type RestoreValues = z.infer<typeof restoreSchema>;

export function RestorePage() {
  const { message, modal } = App.useApp();
  const [completedBackup, setCompletedBackup] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['administration', 'backups'],
    queryFn: administrationApi.backups,
  });
  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RestoreValues>({
    resolver: zodResolver(restoreSchema),
    defaultValues: { backupId: '', confirmed: false as true },
  });
  const selectedBackupId = watch('backupId');
  const selectedBackup = query.data?.find((item) => item.id === selectedBackupId);
  const mutation = useMutation({
    mutationFn: administrationApi.restore,
    onSuccess: (_, backupId) => {
      setCompletedBackup(backupId);
      message.success('Khôi phục dữ liệu mô phỏng thành công.');
    },
    onError: () => message.error('Không thể khôi phục từ bản sao đã chọn.'),
  });

  const requestRestore = handleSubmit((values) => {
    modal.confirm({
      title: 'Xác nhận khôi phục dữ liệu?',
      icon: <SafetyOutlined />,
      content: `Hệ thống sẽ khôi phục từ bản sao ${selectedBackup?.code ?? values.backupId}.`,
      okText: 'Khôi phục',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: async () => mutation.mutateAsync(values.backupId),
    });
  });

  if (query.isLoading) return <PageLoading />;
  if (query.isError) return <PageError onRetry={() => void query.refetch()} />;
  const restorableBackups = query.data?.filter((backup) => backup.status === 'COMPLETED') ?? [];

  return (
    <>
      <PageTitle
        title="Khôi phục dữ liệu"
        subtitle="Chọn một bản sao lưu hoàn tất, kiểm tra thông tin và xác nhận trước khi khôi phục."
      />
      {mutation.isPending && (
        <Alert
          type="info"
          showIcon
          title="Đang khôi phục dữ liệu mô phỏng"
          description={<Progress percent={70} status="active" showInfo={false} />}
          style={{ marginBottom: 16 }}
        />
      )}
      {completedBackup && (
        <Alert
          type="success"
          showIcon
          closable
          onClose={() => setCompletedBackup(null)}
          title="Khôi phục hoàn tất"
          description="Dữ liệu mô phỏng đã được khôi phục và sự kiện đã được ghi vào nhật ký kiểm toán."
          style={{ marginBottom: 16 }}
        />
      )}
      <SurfaceCard>
        {restorableBackups.length === 0 ? (
          <PageEmpty description="Không có bản sao lưu hợp lệ để khôi phục." />
        ) : (
          <form onSubmit={requestRestore} noValidate>
            <Controller
              name="backupId"
              control={control}
              render={({ field }) => (
                <Form.Item
                  label="Bản sao lưu"
                  required
                  validateStatus={errors.backupId ? 'error' : ''}
                  help={errors.backupId?.message}
                >
                  <Select
                    {...field}
                    placeholder="Chọn bản sao lưu hoàn tất"
                    options={restorableBackups.map((backup) => ({
                      value: backup.id,
                      label: `${backup.code} · ${formatDateTime(backup.createdAt)} · ${formatBytes(backup.sizeBytes)}`,
                    }))}
                  />
                </Form.Item>
              )}
            />
            {selectedBackup && (
              <Descriptions bordered column={{ xs: 1, md: 2 }} style={{ marginBottom: 16 }}>
                <Descriptions.Item label="Mã bản sao">{selectedBackup.code}</Descriptions.Item>
                <Descriptions.Item label="Loại">
                  {selectedBackup.type === 'FULL' ? 'Toàn bộ' : 'Một phần'}
                </Descriptions.Item>
                <Descriptions.Item label="Thời điểm">
                  {formatDateTime(selectedBackup.createdAt)}
                </Descriptions.Item>
                <Descriptions.Item label="Dung lượng">
                  {formatBytes(selectedBackup.sizeBytes)}
                </Descriptions.Item>
              </Descriptions>
            )}
            <Controller
              name="confirmed"
              control={control}
              render={({ field }) => (
                <Form.Item
                  validateStatus={errors.confirmed ? 'error' : ''}
                  help={errors.confirmed?.message}
                >
                  <Checkbox
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                  >
                    Tôi đã kiểm tra bản sao lưu và hiểu rằng thao tác khôi phục có thể thay đổi dữ
                    liệu hiện tại.
                  </Checkbox>
                </Form.Item>
              )}
            />
            <Flex justify="flex-end">
              <Button danger type="primary" htmlType="submit" loading={mutation.isPending}>
                Khôi phục dữ liệu
              </Button>
            </Flex>
          </form>
        )}
      </SurfaceCard>
    </>
  );
}
