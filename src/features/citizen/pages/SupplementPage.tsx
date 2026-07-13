import { InboxOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, List, message, Result, Space, Upload } from 'antd';
import type { UploadFile, UploadProps } from 'antd';
import { useState } from 'react';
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
  citizenMessages,
  formatDateTime,
  getCitizenApiError,
  isAllowedUpload,
  isSupplementStatus,
} from '../utils';

function metadata(files: UploadFile[]) {
  return files.map((file) => ({
    name: file.name,
    fileName: file.name,
    type: file.type ?? file.originFileObj?.type ?? 'application/octet-stream',
    size: file.size ?? file.originFileObj?.size ?? 0,
  }));
}

export function SupplementPage() {
  const { id } = useParams();
  const application = useApplication(id);
  const transition = useTransitionApplication(id ?? '');
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [comment, setComment] = useState('');
  const [fileError, setFileError] = useState('');
  const [completed, setCompleted] = useState(false);
  const [pageLoadedAt] = useState(() => Date.now());

  const uploadProps: UploadProps = {
    multiple: true,
    accept: '.pdf,.jpg,.jpeg,.png',
    fileList: files,
    beforeUpload: (file) => {
      if (!isAllowedUpload(file)) {
        setFileError(citizenMessages.invalidFile);
        message.error(citizenMessages.invalidFile);
        return Upload.LIST_IGNORE;
      }
      setFileError('');
      return false;
    },
    onChange: ({ fileList }) => {
      setFiles(fileList);
      if (fileList.length) setFileError('');
    },
  };

  if (!id) return <CitizenEmpty description="Không xác định được hồ sơ." />;
  if (application.isLoading) return <CitizenLoading rows={10} />;
  if (application.isError) {
    return <CitizenError error={application.error} onRetry={() => void application.refetch()} />;
  }
  if (!application.data) return <CitizenEmpty description="Không có dữ liệu." />;

  const item = application.data;
  const request = item.supplementRequest;
  const expired = Boolean(request?.deadline && new Date(request.deadline).getTime() < pageLoadedAt);
  const allowed = isSupplementStatus(item.status) && !expired;

  const submit = async () => {
    if (!files.length) {
      setFileError(citizenMessages.missingDocuments);
      return;
    }
    try {
      await transition.mutateAsync({
        action: 'SUBMIT_SUPPLEMENT',
        comment: comment.trim() || undefined,
        documents: metadata(files),
      });
      message.success(citizenMessages.supplemented);
      setCompleted(true);
    } catch {
      // The mutation error stays visible and the selected files remain available for retry.
    }
  };

  if (completed) {
    return (
      <Result
        status="success"
        title={citizenMessages.supplemented}
        subTitle="Hồ sơ đã được chuyển lại đúng hàng đợi xử lý."
        extra={
          <Button type="primary">
            <Link to={`/citizen/applications/${id}`}>Xem chi tiết hồ sơ</Link>
          </Button>
        }
      />
    );
  }

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        back
        title="Bổ sung hồ sơ"
        subtitle={`${item.code} · ${item.policyTitle}`}
        extra={<CitizenStatusTag status={item.status} />}
      />

      {expired && <Alert showIcon type="error" title={citizenMessages.supplementExpired} />}
      {!isSupplementStatus(item.status) && (
        <Alert
          showIcon
          type="warning"
          title="Hồ sơ hiện không cho phép bổ sung giấy tờ."
          description="Vui lòng xem tiến độ xử lý hoặc liên hệ bộ phận hỗ trợ nếu cần làm rõ."
        />
      )}
      {transition.isError && (
        <Alert
          closable
          showIcon
          type="error"
          title="Không thể gửi tài liệu bổ sung"
          description={getCitizenApiError(transition.error)}
          onClose={() => transition.reset()}
        />
      )}

      <SurfaceCard title="Nội dung yêu cầu">
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Alert
            showIcon
            type="warning"
            title={request?.reason || 'Cơ quan xử lý yêu cầu bổ sung hồ sơ.'}
            description={`Hạn bổ sung: ${formatDateTime(request?.deadline)}`}
          />
          {request?.requiredDocuments.length ? (
            <List
              header="Giấy tờ cần bổ sung"
              size="small"
              bordered
              dataSource={request.requiredDocuments}
              renderItem={(document) => <List.Item>{document}</List.Item>}
            />
          ) : null}
        </Space>
      </SurfaceCard>

      <SurfaceCard title="Tài liệu bổ sung">
        <Form layout="vertical">
          <Form.Item
            label="Tệp đính kèm"
            required
            validateStatus={fileError ? 'error' : undefined}
            help={fileError}
          >
            <Upload.Dragger {...uploadProps} disabled={!allowed || transition.isPending}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">Kéo thả tệp hoặc nhấn để chọn</p>
              <p className="ant-upload-hint">PDF, JPG hoặc PNG; tối đa 10 MB cho mỗi tệp.</p>
            </Upload.Dragger>
          </Form.Item>
          <Form.Item label="Ghi chú cho cán bộ xử lý">
            <Input.TextArea
              value={comment}
              rows={4}
              maxLength={1000}
              showCount
              disabled={!allowed || transition.isPending}
              placeholder="Mô tả ngắn gọn nội dung đã bổ sung"
              onChange={(event) => setComment(event.target.value)}
            />
          </Form.Item>
          <Space wrap>
            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={transition.isPending}
              disabled={!allowed || transition.isPending}
              onClick={() => void submit()}
            >
              Gửi hồ sơ bổ sung
            </Button>
            <Button disabled={transition.isPending}>
              <Link to={`/citizen/applications/${id}`}>Hủy</Link>
            </Button>
          </Space>
        </Form>
      </SurfaceCard>
    </Space>
  );
}
