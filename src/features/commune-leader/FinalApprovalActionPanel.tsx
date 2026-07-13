import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Form, Input, Modal, Space, message } from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { useState } from 'react';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useLeaderTransition } from './hooks';
import type { FinalApplication } from './model';

const schema = z.object({ note: z.string().trim().min(5, 'Vui lòng nhập ý kiến phê duyệt.') });
type ApprovalForm = z.infer<typeof schema>;

export function FinalApprovalActionPanel({ application }: { application: FinalApplication }) {
  const mutation = useLeaderTransition(application.id);
  const navigate = useNavigate();
  const [modal, setModal] = useState<'REJECT' | 'RETURN' | null>(null);
  const [reason, setReason] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ApprovalForm>({ resolver: zodResolver(schema), defaultValues: { note: '' } });
  const stage = application.workflowStage ?? application.status;
  const allowed =
    ['FINAL_APPROVAL', 'PENDING_FINAL_APPROVAL'].includes(stage) &&
    ['UNDER_REVIEW', 'PENDING_FINAL_APPROVAL'].includes(application.status);
  const approve = handleSubmit((values) =>
    mutation.mutate(
      { action: 'FINAL_APPROVE', payload: { note: values.note } },
      {
        onSuccess: () => {
          message.success('Phê duyệt cuối cùng thành công.');
          navigate(`/commune-leader/approvals/${application.id}/sign`);
        },
      },
    ),
  );
  const confirm = () => {
    if (!reason.trim() || !modal) return;
    mutation.mutate(
      {
        action: modal === 'REJECT' ? 'REJECT_AS_FINAL' : 'RETURN_FOR_REREVIEW',
        payload: { reason: reason.trim() },
      },
      {
        onSuccess: () => {
          message.success(
            modal === 'REJECT'
              ? 'Hồ sơ đã bị từ chối. Vui lòng kiểm tra lý do xử lý.'
              : 'Hồ sơ đã được trả về để rà soát lại.',
          );
          setModal(null);
          setReason('');
        },
      },
    );
  };
  return (
    <>
      <form onSubmit={approve}>
        <Form.Item
          label="Ý kiến của Lãnh đạo xã"
          required
          validateStatus={errors.note ? 'error' : undefined}
          help={errors.note?.message}
        >
          <Controller
            name="note"
            control={control}
            render={({ field }) => (
              <Input.TextArea {...field} rows={4} maxLength={1000} showCount />
            )}
          />
        </Form.Item>
        {mutation.isError ? (
          <Alert
            type="error"
            showIcon
            title="Thao tác không thành công. Vui lòng thử lại sau."
            style={{ marginBottom: 16 }}
          />
        ) : null}
        <Space wrap>
          <Button disabled={!allowed} onClick={() => setModal('RETURN')}>
            Yêu cầu rà soát lại
          </Button>
          <Button danger disabled={!allowed} onClick={() => setModal('REJECT')}>
            Từ chối
          </Button>
          <Button type="primary" htmlType="submit" disabled={!allowed} loading={mutation.isPending}>
            Phê duyệt cuối cùng
          </Button>
        </Space>
      </form>
      <Modal
        title={modal === 'REJECT' ? 'Từ chối hồ sơ' : 'Yêu cầu rà soát lại'}
        open={Boolean(modal)}
        onCancel={() => setModal(null)}
        onOk={confirm}
        okText="Xác nhận"
        cancelText="Quay lại"
        confirmLoading={mutation.isPending}
        okButtonProps={{ danger: modal === 'REJECT', disabled: !reason.trim() }}
      >
        <Form layout="vertical">
          <Form.Item label="Lý do" required>
            <Input.TextArea
              rows={4}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              showCount
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
