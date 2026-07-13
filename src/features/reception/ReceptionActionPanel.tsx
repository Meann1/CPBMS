import { CheckOutlined, CloseCircleOutlined, FileAddOutlined } from '@ant-design/icons';
import { Alert, Button, DatePicker, Form, Input, Modal, Space, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { useReceptionTransition } from './hooks';
import type { ApplicationRecord } from './model';

type ActionKind = 'SUPPLEMENT' | 'CANCEL' | null;

export function ReceptionActionPanel({ application }: { application: ApplicationRecord }) {
  const transition = useReceptionTransition(application.id);
  const [action, setAction] = useState<ActionKind>(null);
  const [reason, setReason] = useState('');
  const [deadline, setDeadline] = useState<Dayjs | null>(dayjs().add(7, 'day'));
  const [requiredDocuments, setRequiredDocuments] = useState('');
  const stage = application.workflowStage ?? application.status;
  const canProcess =
    ['INTAKE', 'SUBMITTED', 'PENDING_INTAKE_REVIEW', 'INTAKE_DRAFT'].includes(stage) &&
    ['SUBMITTED', 'PENDING_INTAKE_REVIEW', 'INTAKE_DRAFT'].includes(application.status);

  const reset = () => {
    setAction(null);
    setReason('');
    setDeadline(dayjs().add(7, 'day'));
    setRequiredDocuments('');
    transition.reset();
  };

  const submitModal = () => {
    if (!reason.trim()) return;
    if (action === 'SUPPLEMENT' && (!deadline || !requiredDocuments.trim())) return;
    transition.mutate(
      action === 'SUPPLEMENT'
        ? {
            action: 'REQUEST_SUPPLEMENT_AT_INTAKE',
            reason: reason.trim(),
            deadline: deadline?.endOf('day').toISOString(),
            requiredDocuments: requiredDocuments
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean),
          }
        : { action: 'CANCEL_INTAKE', reason: reason.trim() },
      {
        onSuccess: () => {
          message.success(
            action === 'SUPPLEMENT'
              ? 'Yêu cầu bổ sung hồ sơ đã được gửi đến công dân.'
              : 'Hồ sơ tiếp nhận đã được hủy.',
          );
          reset();
        },
      },
    );
  };

  const transfer = () => {
    transition.mutate(
      { action: 'TRANSFER_TO_APPRAISAL', comment: 'Hồ sơ đã hoàn tất kiểm tra tiếp nhận.' },
      { onSuccess: () => message.success('Hồ sơ đã được chuyển sang bước thẩm định.') },
    );
  };

  return (
    <>
      <Space wrap>
        <Button
          icon={<FileAddOutlined />}
          disabled={!canProcess}
          onClick={() => setAction('SUPPLEMENT')}
        >
          Yêu cầu bổ sung
        </Button>
        <Button
          danger
          icon={<CloseCircleOutlined />}
          disabled={!canProcess}
          onClick={() => setAction('CANCEL')}
        >
          Hủy hồ sơ
        </Button>
        <Button
          type="primary"
          icon={<CheckOutlined />}
          disabled={!canProcess}
          loading={transition.isPending}
          onClick={transfer}
        >
          Chuyển thẩm định
        </Button>
      </Space>
      {transition.isError ? (
        <Alert
          style={{ marginTop: 12 }}
          type="error"
          showIcon
          title="Thao tác không thành công. Vui lòng thử lại sau."
        />
      ) : null}
      <Modal
        title={action === 'SUPPLEMENT' ? 'Yêu cầu bổ sung hồ sơ' : 'Hủy hồ sơ tiếp nhận'}
        open={Boolean(action)}
        onCancel={reset}
        onOk={submitModal}
        okText="Xác nhận"
        cancelText="Quay lại"
        confirmLoading={transition.isPending}
        okButtonProps={{
          disabled:
            !reason.trim() || (action === 'SUPPLEMENT' && (!deadline || !requiredDocuments.trim())),
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Lý do" required>
            <Input.TextArea
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              showCount
            />
          </Form.Item>
          {action === 'SUPPLEMENT' ? (
            <>
              <Form.Item
                label="Giấy tờ cần bổ sung"
                required
                extra="Phân tách nhiều giấy tờ bằng dấu phẩy."
              >
                <Input.TextArea
                  rows={3}
                  value={requiredDocuments}
                  onChange={(event) => setRequiredDocuments(event.target.value)}
                />
              </Form.Item>
              <Form.Item label="Hạn bổ sung" required>
                <DatePicker
                  value={deadline}
                  onChange={setDeadline}
                  disabledDate={(date) => date.isBefore(dayjs(), 'day')}
                  style={{ width: '100%' }}
                  format="DD/MM/YYYY"
                />
              </Form.Item>
            </>
          ) : null}
        </Form>
      </Modal>
    </>
  );
}
