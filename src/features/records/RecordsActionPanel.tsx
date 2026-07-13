import { Alert, Button, Form, Input, Modal, Space, message } from 'antd';
import { useState } from 'react';
import { useRecordsTransition } from './hooks';
import type { RecordsApplication } from './model';

export function RecordsActionPanel({ application }: { application: RecordsApplication }) {
  const mutation = useRecordsTransition(application.id);
  const [retract, setRetract] = useState(false);
  const [reason, setReason] = useState('');
  const current = mutation.data ?? application;
  const stage = current.workflowStage ?? current.status;
  const canPublish =
    ['RESULT_PUBLICATION', 'DECISION_ISSUED', 'DECISION_ISSUED_AWAITING_PUBLICATION'].includes(
      stage,
    ) && !current.publishedAt;
  const canArchive =
    (stage === 'RESULT_PUBLICATION' && Boolean(current.publishedAt)) ||
    stage === 'RESULT_PUBLISHED';
  const canRetract = [
    'RESULT_PUBLICATION',
    'ARCHIVED',
    'DECISION_ISSUED',
    'RESULT_PUBLISHED',
  ].includes(stage);
  const publish = () =>
    mutation.mutate(
      { action: 'PUBLISH_RESULT' },
      { onSuccess: () => message.success('Kết quả giải quyết hồ sơ đã được công bố.') },
    );
  const archive = () =>
    mutation.mutate(
      { action: 'ARCHIVE_APPLICATION' },
      { onSuccess: () => message.success('Lưu thông tin thành công.') },
    );
  const retractDecision = () => {
    if (!reason.trim()) return;
    mutation.mutate(
      { action: 'RETRACT_DECISION', payload: { reason: reason.trim() } },
      {
        onSuccess: () => {
          message.success('Văn bản đã được thu hồi và ghi nhận lịch sử.');
          setRetract(false);
          setReason('');
        },
      },
    );
  };
  return (
    <>
      <Space wrap>
        <Button
          type="primary"
          disabled={!canPublish}
          loading={mutation.isPending}
          onClick={publish}
        >
          Công bố kết quả
        </Button>
        <Button disabled={!canArchive} loading={mutation.isPending} onClick={archive}>
          Lưu trữ hồ sơ
        </Button>
        <Button danger disabled={!canRetract} onClick={() => setRetract(true)}>
          Thu hồi văn bản
        </Button>
      </Space>
      {mutation.isError ? (
        <Alert
          style={{ marginTop: 12 }}
          type="error"
          showIcon
          title="Thao tác không thành công. Vui lòng thử lại sau."
        />
      ) : null}
      <Modal
        title="Thu hồi văn bản đã ban hành"
        open={retract}
        onCancel={() => setRetract(false)}
        onOk={retractDecision}
        okText="Xác nhận thu hồi"
        okButtonProps={{ danger: true, disabled: !reason.trim() }}
        confirmLoading={mutation.isPending}
        cancelText="Quay lại"
      >
        <Form layout="vertical">
          <Form.Item label="Lý do và căn cứ thu hồi" required>
            <Input.TextArea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={4}
              maxLength={1000}
              showCount
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
