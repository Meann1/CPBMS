import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Form, Input, Modal, Space, message } from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { useState } from 'react';
import { z } from 'zod';
import { useHeadTransition } from './hooks';
import type { HeadApplication } from './model';

const schema = z.object({ opinion: z.string().trim().min(5, 'Vui lòng nhập ý kiến rà soát.') });
type FormValue = z.infer<typeof schema>;

export function HeadActionPanel({ application }: { application: HeadApplication }) {
  const mutation = useHeadTransition(application.id);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValue>({ resolver: zodResolver(schema), defaultValues: { opinion: '' } });
  const stage = application.workflowStage ?? application.status;
  const allowed =
    ['HEAD_REVIEW', 'RETURNED_FOR_REREVIEW', 'PENDING_HEAD_REVIEW'].includes(stage) &&
    ['UNDER_REVIEW', 'PENDING_HEAD_REVIEW'].includes(application.status);

  const forward = handleSubmit((values) =>
    mutation.mutate(
      { action: 'SUBMIT_TO_COMMUNE_LEADER', payload: { headOpinion: values.opinion } },
      { onSuccess: () => message.success('Phê duyệt hồ sơ thành công.') },
    ),
  );
  const reject = () => {
    if (!reason.trim()) return;
    mutation.mutate(
      { action: 'REJECT_AS_HEAD', payload: { reason: reason.trim() } },
      {
        onSuccess: () => {
          message.success('Hồ sơ đã bị từ chối. Vui lòng kiểm tra lý do xử lý.');
          setRejectOpen(false);
          setReason('');
        },
      },
    );
  };
  return (
    <>
      <form onSubmit={forward}>
        <Form.Item
          label="Ý kiến của Trưởng phòng"
          required
          validateStatus={errors.opinion ? 'error' : undefined}
          help={errors.opinion?.message}
        >
          <Controller
            name="opinion"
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
          <Button danger disabled={!allowed} onClick={() => setRejectOpen(true)}>
            Từ chối
          </Button>
          <Button htmlType="submit" type="primary" disabled={!allowed} loading={mutation.isPending}>
            Phê duyệt và trình Lãnh đạo xã
          </Button>
        </Space>
      </form>
      <Modal
        title="Từ chối tại cấp Trưởng phòng"
        open={rejectOpen}
        onCancel={() => setRejectOpen(false)}
        onOk={reject}
        okText="Xác nhận từ chối"
        okButtonProps={{ danger: true, disabled: !reason.trim() }}
        confirmLoading={mutation.isPending}
        cancelText="Quay lại"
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
