import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Row,
  Space,
  Typography,
  message,
} from 'antd';
import { Controller, useForm } from 'react-hook-form';
import { useState } from 'react';
import { z } from 'zod';
import { useAppraisalTransition } from './hooks';
import type { AppraisalApplication } from './model';

const reviewSchema = z.object({
  eligibilityResult: z.enum(['ELIGIBLE', 'INELIGIBLE']),
  benefitAmount: z.number().nonnegative('Mức trợ cấp không được âm.'),
  note: z.string().trim().min(5, 'Vui lòng nhập kết luận thẩm định.'),
});
type ReviewForm = z.infer<typeof reviewSchema>;

export function AppraisalActionPanel({ application }: { application: AppraisalApplication }) {
  const mutation = useAppraisalTransition(application.id);
  const [modal, setModal] = useState<'SUPPLEMENT' | 'REJECT' | null>(null);
  const [reason, setReason] = useState('');
  const [documents, setDocuments] = useState('');
  const [deadline, setDeadline] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      eligibilityResult: application.eligibilityResult === 'INELIGIBLE' ? 'INELIGIBLE' : 'ELIGIBLE',
      benefitAmount: application.benefitAmount ?? 0,
      note: application.appraisalNote ?? '',
    },
  });
  const stage = application.workflowStage ?? application.status;
  const allowed =
    ['APPRAISAL', 'PENDING_REVIEW', 'PENDING_APPRAISAL'].includes(stage) &&
    ['UNDER_REVIEW', 'PENDING_REVIEW', 'PENDING_APPRAISAL'].includes(application.status);

  const save = handleSubmit((values) =>
    mutation.mutate(
      { action: 'SAVE_APPRAISAL', payload: values },
      { onSuccess: () => message.success('Lưu kết quả thẩm định thành công.') },
    ),
  );

  const submitToHead = () => {
    const values = getValues();
    mutation.mutate(
      { action: 'SUBMIT_TO_HEAD', payload: values },
      { onSuccess: () => message.success('Hồ sơ đã được trình phê duyệt.') },
    );
  };

  const confirmModal = () => {
    if (!reason.trim()) return;
    if (modal === 'SUPPLEMENT' && (!documents.trim() || !deadline)) return;
    mutation.mutate(
      modal === 'SUPPLEMENT'
        ? {
            action: 'REQUEST_SUPPLEMENT_AT_APPRAISAL',
            reason: reason.trim(),
            requiredDocuments: documents
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean),
            deadline: new Date(`${deadline}T23:59:59`).toISOString(),
          }
        : { action: 'REJECT_AT_APPRAISAL', reason: reason.trim() },
      {
        onSuccess: () => {
          message.success(
            modal === 'SUPPLEMENT'
              ? 'Yêu cầu bổ sung hồ sơ đã được gửi đến công dân.'
              : 'Hồ sơ đã bị từ chối. Vui lòng kiểm tra lý do xử lý.',
          );
          setModal(null);
          setReason('');
          setDocuments('');
          setDeadline('');
        },
      },
    );
  };

  return (
    <>
      <form onSubmit={save}>
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item
              label="Kết quả điều kiện"
              required
              validateStatus={errors.eligibilityResult ? 'error' : undefined}
              help={errors.eligibilityResult?.message}
            >
              <Controller
                name="eligibilityResult"
                control={control}
                render={({ field }) => (
                  <Radio.Group
                    {...field}
                    options={[
                      { value: 'ELIGIBLE', label: 'Đủ điều kiện' },
                      { value: 'INELIGIBLE', label: 'Chưa đủ điều kiện' },
                    ]}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item
              label="Mức trợ cấp đề xuất"
              required
              validateStatus={errors.benefitAmount ? 'error' : undefined}
              help={errors.benefitAmount?.message}
            >
              <Controller
                name="benefitAmount"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    {...field}
                    min={0}
                    step={10000}
                    style={{ width: '100%' }}
                    formatter={(value) => `${value ?? 0}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    parser={(value) => Number((value ?? '').replace(/\./g, '')) as 0}
                    addonAfter="đồng"
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col span={24}>
            <Form.Item
              label="Kết luận thẩm định"
              required
              validateStatus={errors.note ? 'error' : undefined}
              help={errors.note?.message}
            >
              <Controller
                name="note"
                control={control}
                render={({ field }) => (
                  <Input.TextArea {...field} rows={4} maxLength={1500} showCount />
                )}
              />
            </Form.Item>
          </Col>
        </Row>
        {mutation.isError ? (
          <Alert
            type="error"
            showIcon
            title="Thao tác không thành công. Vui lòng thử lại sau."
            style={{ marginBottom: 16 }}
          />
        ) : null}
        <Space wrap>
          <Button htmlType="submit" disabled={!allowed} loading={mutation.isPending}>
            Lưu thẩm định
          </Button>
          <Button disabled={!allowed} onClick={() => setModal('SUPPLEMENT')}>
            Yêu cầu bổ sung
          </Button>
          <Button danger disabled={!allowed} onClick={() => setModal('REJECT')}>
            Từ chối
          </Button>
          <Button
            type="primary"
            disabled={!allowed}
            loading={mutation.isPending}
            onClick={submitToHead}
          >
            Trình Trưởng phòng
          </Button>
        </Space>
      </form>
      <Modal
        title={modal === 'SUPPLEMENT' ? 'Yêu cầu bổ sung hồ sơ' : 'Từ chối tại bước thẩm định'}
        open={Boolean(modal)}
        onCancel={() => setModal(null)}
        onOk={confirmModal}
        okText="Xác nhận"
        cancelText="Quay lại"
        confirmLoading={mutation.isPending}
        okButtonProps={{
          disabled: !reason.trim() || (modal === 'SUPPLEMENT' && (!documents.trim() || !deadline)),
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Lý do" required>
            <Input.TextArea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={500}
              showCount
            />
          </Form.Item>
          {modal === 'SUPPLEMENT' ? (
            <>
              <Form.Item label="Giấy tờ cần bổ sung" required extra="Phân tách bằng dấu phẩy.">
                <Input.TextArea
                  value={documents}
                  onChange={(event) => setDocuments(event.target.value)}
                  rows={3}
                />
              </Form.Item>
              <Form.Item label="Hạn bổ sung" required>
                <Input
                  type="date"
                  value={deadline}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setDeadline(event.target.value)}
                />
              </Form.Item>
            </>
          ) : null}
          <Typography.Text type="secondary">
            Lý do sẽ được lưu trong lịch sử và hiển thị cho công dân.
          </Typography.Text>
        </Form>
      </Modal>
    </>
  );
}
