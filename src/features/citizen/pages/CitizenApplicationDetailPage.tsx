import {
  DownloadOutlined,
  EditOutlined,
  FileAddOutlined,
  FileTextOutlined,
  SendOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Col,
  Descriptions,
  List,
  Row,
  Space,
  Timeline,
  Typography,
} from 'antd';
import { Link, useParams } from 'react-router-dom';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import {
  CitizenEmpty,
  CitizenError,
  CitizenLoading,
  CitizenStatusTag,
} from '../components/CitizenCommon';
import { useApplication, useTransitionApplication } from '../hooks';
import {
  formatCurrency,
  formatDateTime,
  getCitizenApiError,
  isSupplementStatus,
  workflowStageLabels,
} from '../utils';

export function CitizenApplicationDetailPage() {
  const { id } = useParams();
  const application = useApplication(id);
  const submitDraft = useTransitionApplication(id ?? '');
  const { message, modal } = App.useApp();

  if (!id) return <CitizenEmpty description="Không xác định được hồ sơ." />;
  if (application.isLoading) return <CitizenLoading rows={12} />;
  if (application.isError) {
    return <CitizenError error={application.error} onRetry={() => void application.refetch()} />;
  }
  if (!application.data) return <CitizenEmpty description="Không có dữ liệu." />;

  const item = application.data;
  const canEditDraft = item.status === 'DRAFT';
  const canSupplement = isSupplementStatus(item.status);
  const decisionReady = Boolean(item.decision?.documentUrl);
  const confirmSubmitDraft = () => {
    modal.confirm({
      title: 'Gửi hồ sơ sang bước tiếp nhận?',
      content: 'Hồ sơ đã gửi sẽ không còn được chỉnh sửa như bản nháp.',
      okText: 'Gửi hồ sơ',
      cancelText: 'Hủy',
      onOk: async () => {
        await submitDraft.mutateAsync({ action: 'SUBMIT_APPLICATION' });
        message.success('Đã gửi hồ sơ sang bước tiếp nhận.');
      },
    });
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        back
        title={`Hồ sơ ${item.code}`}
        subtitle={item.policyTitle}
        extra={
          <Space wrap>
            <CitizenStatusTag status={item.status} />
            {canEditDraft && (
              <Button icon={<EditOutlined />}>
                <Link to={`/citizen/applications/${item.id}/edit`}>Chỉnh sửa</Link>
              </Button>
            )}
            {canEditDraft && (
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={submitDraft.isPending}
                onClick={confirmSubmitDraft}
              >
                Gửi hồ sơ
              </Button>
            )}
            {canSupplement && (
              <Button type="primary" icon={<FileAddOutlined />}>
                <Link to={`/citizen/applications/${item.id}/supplement`}>Bổ sung hồ sơ</Link>
              </Button>
            )}
            {decisionReady && (
              <Button
                icon={<DownloadOutlined />}
                href={item.decision?.documentUrl}
                target="_blank"
                rel="noreferrer"
              >
                Xem quyết định
              </Button>
            )}
          </Space>
        }
      />

      {submitDraft.isError && (
        <Alert
          closable
          showIcon
          type="error"
          title="Không thể gửi hồ sơ"
          description={getCitizenApiError(submitDraft.error)}
          onClose={() => submitDraft.reset()}
        />
      )}

      {canSupplement && item.supplementRequest && (
        <Alert
          showIcon
          type="warning"
          title="Hồ sơ cần được bổ sung"
          description={
            <Space direction="vertical" size={4}>
              <span>{item.supplementRequest.reason}</span>
              <span>Hạn bổ sung: {formatDateTime(item.supplementRequest.deadline)}</span>
            </Space>
          }
          action={
            <Button type="primary">
              <Link to={`/citizen/applications/${item.id}/supplement`}>Bổ sung ngay</Link>
            </Button>
          }
        />
      )}
      {item.rejectionReason && (
        <Alert
          showIcon
          type="error"
          title="Hồ sơ đã bị từ chối. Vui lòng kiểm tra lý do xử lý."
          description={item.rejectionReason}
        />
      )}

      <Row gutter={[20, 20]}>
        <Col xs={24} xl={15}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            <SurfaceCard title="Thông tin hồ sơ">
              <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="Mã hồ sơ">{item.code}</Descriptions.Item>
                <Descriptions.Item label="Trạng thái">
                  <CitizenStatusTag status={item.status} />
                </Descriptions.Item>
                <Descriptions.Item label="Chính sách" span={2}>
                  {item.policyTitle}
                </Descriptions.Item>
                <Descriptions.Item label="Ngày nộp">
                  {formatDateTime(item.submittedAt)}
                </Descriptions.Item>
                <Descriptions.Item label="Cập nhật">
                  {formatDateTime(item.updatedAt)}
                </Descriptions.Item>
                <Descriptions.Item label="Kênh nộp">
                  {item.submissionChannel === 'ONLINE'
                    ? 'Trực tuyến'
                    : (item.submissionChannel ?? '—')}
                </Descriptions.Item>
                <Descriptions.Item label="Giai đoạn xử lý">
                  {item.workflowStage
                    ? (workflowStageLabels[item.workflowStage] ?? item.workflowStage)
                    : '—'}
                </Descriptions.Item>
              </Descriptions>
            </SurfaceCard>

            <SurfaceCard title="Thông tin người được đăng ký">
              <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="Họ và tên">{item.applicantName ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Số định danh">{item.citizenId ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Ngày sinh">{item.dateOfBirth ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Số điện thoại">{item.phone ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Email">{item.email ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Số thành viên hộ">
                  {item.householdSize ?? '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Thu nhập hộ">
                  {formatCurrency(item.monthlyIncome)}
                </Descriptions.Item>
                <Descriptions.Item label="Địa chỉ" span={2}>
                  {item.address ?? '—'}
                </Descriptions.Item>
              </Descriptions>
            </SurfaceCard>

            <SurfaceCard title={`Giấy tờ đã nộp (${item.documents.length})`}>
              {item.documents.length ? (
                <List
                  dataSource={item.documents}
                  renderItem={(document) => (
                    <List.Item
                      actions={
                        document.url
                          ? [
                              <Button
                                key="preview"
                                type="link"
                                href={document.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Xem tệp
                              </Button>,
                            ]
                          : undefined
                      }
                    >
                      <List.Item.Meta
                        avatar={<FileTextOutlined />}
                        title={document.name || document.fileName}
                        description={`Tải lên: ${formatDateTime(document.uploadedAt)}${document.status ? ` · ${document.status}` : ''}`}
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <CitizenEmpty description="Chưa có giấy tờ được tải lên." />
              )}
            </SurfaceCard>
          </Space>
        </Col>

        <Col xs={24} xl={9}>
          <Space direction="vertical" size={20} style={{ width: '100%' }}>
            <SurfaceCard title="Tiến độ xử lý">
              {item.history.length ? (
                <Timeline
                  items={item.history.map((history) => ({
                    color: history.status === 'REJECTED' ? 'red' : 'blue',
                    children: (
                      <Space direction="vertical" size={2}>
                        <Typography.Text strong>{history.action}</Typography.Text>
                        <Typography.Text>{history.description}</Typography.Text>
                        {history.comment && (
                          <Typography.Text type="secondary">
                            Ghi chú: {history.comment}
                          </Typography.Text>
                        )}
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {formatDateTime(history.timestamp)}
                          {history.actorName ? ` · ${history.actorName}` : ''}
                        </Typography.Text>
                      </Space>
                    ),
                  }))}
                />
              ) : (
                <CitizenEmpty description="Chưa có lịch sử xử lý." />
              )}
            </SurfaceCard>

            {item.decision && (
              <SurfaceCard title="Quyết định">
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="Số quyết định">
                    {item.decision.code ?? '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Ngày ký">
                    {formatDateTime(item.decision.signedAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Ngày ban hành">
                    {formatDateTime(item.decision.issuedAt)}
                  </Descriptions.Item>
                </Descriptions>
              </SurfaceCard>
            )}
          </Space>
        </Col>
      </Row>
    </Space>
  );
}
