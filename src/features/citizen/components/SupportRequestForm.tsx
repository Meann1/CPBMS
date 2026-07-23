import { InboxOutlined, SendOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Col, Form, Input, message, Row, Select, Space, Tag, Upload } from 'antd';
import type { UploadFile, UploadProps } from 'antd';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { SurfaceCard } from '../../../shared/components/PageElements';
import { useSubmitFeedback, useSubmitSupport } from '../hooks';
import {
  SUPPORT_REQUEST_CATEGORIES,
  type SupportRequestCategory,
  type SupportRequestResult,
} from '../types';
import { citizenMessages, getCitizenApiError, isAllowedUpload } from '../utils';
import { CitizenSuccessResult } from './CitizenCommon';

const requestSchema = z.object({
  subject: z.string().trim().min(3, 'Vui lòng nhập tiêu đề yêu cầu.'),
  category: z.string().min(1, 'Vui lòng chọn nhóm nội dung.'),
  content: z
    .string()
    .trim()
    .min(10, 'Nội dung cần có ít nhất 10 ký tự.')
    .max(3000, 'Nội dung không được quá 3.000 ký tự.'),
  contactEmail: z.union([z.literal(''), z.email('Email không hợp lệ.')]),
  contactPhone: z.string().max(20, 'Số điện thoại không hợp lệ.'),
});

type RequestForm = z.infer<typeof requestSchema>;

const SUPPORT_CATEGORIES: Array<{ value: SupportRequestCategory; label: string }> = [
  { value: 'APPLICATION_GUIDANCE', label: 'Hướng dẫn nộp và theo dõi hồ sơ' },
  { value: 'POLICY_CLARIFICATION', label: 'Giải thích chính sách' },
  { value: 'TECHNICAL_ISSUE', label: 'Sự cố kỹ thuật' },
];

const FEEDBACK_CATEGORIES = [
  { value: 'FEEDBACK', label: 'Phản ánh' },
  { value: 'COMPLAINT', label: 'Kiến nghị' },
  { value: 'RECOMMENDATION', label: 'Đề xuất cải tiến' },
];

function isSupportCategory(value: string): value is SupportRequestCategory {
  return SUPPORT_REQUEST_CATEGORIES.includes(value as SupportRequestCategory);
}

export function SupportRequestForm({ mode }: { mode: 'SUPPORT' | 'FEEDBACK' }) {
  const submitSupport = useSubmitSupport();
  const submitFeedback = useSubmitFeedback();
  const [attachment, setAttachment] = useState<UploadFile>();
  const [attachmentError, setAttachmentError] = useState('');
  const [result, setResult] = useState<SupportRequestResult>();
  const categories = mode === 'SUPPORT' ? SUPPORT_CATEGORIES : FEEDBACK_CATEGORIES;
  const activeMutation = mode === 'SUPPORT' ? submitSupport : submitFeedback;
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RequestForm>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      subject: '',
      category: categories[0].value,
      content: '',
      contactEmail: '',
      contactPhone: '',
    },
  });

  const uploadProps: UploadProps = {
    accept: '.pdf,.jpg,.jpeg,.png',
    maxCount: 1,
    fileList: attachment ? [attachment] : [],
    beforeUpload: (file) => {
      if (!isAllowedUpload(file)) {
        setAttachmentError(citizenMessages.invalidFile);
        message.error(citizenMessages.invalidFile);
        return Upload.LIST_IGNORE;
      }
      setAttachmentError('');
      return false;
    },
    onChange: ({ fileList }) => setAttachment(fileList.at(-1)),
    onRemove: () => {
      setAttachment(undefined);
      return true;
    },
  };

  const submit = async (values: RequestForm) => {
    try {
      if (mode === 'SUPPORT') {
        if (!isSupportCategory(values.category)) {
          setError('category', { message: 'Nhóm nội dung không được Backend hỗ trợ.' });
          return;
        }
        const created = await submitSupport.mutateAsync({
          subject: values.subject,
          category: values.category,
          content: values.content,
        });
        message.success('Gửi yêu cầu hỗ trợ thành công.');
        setResult(created);
        return;
      }

      const created = await submitFeedback.mutateAsync({
        ...values,
        category: values.category === 'COMPLAINT' ? 'COMPLAINT' : 'FEEDBACK',
        attachment: attachment
          ? {
              name: attachment.name,
              type: attachment.type ?? attachment.originFileObj?.type ?? 'application/octet-stream',
              size: attachment.size ?? attachment.originFileObj?.size ?? 0,
            }
          : undefined,
      });
      message.success(citizenMessages.saved);
      setResult(created);
    } catch {
      // The selected mutation keeps the normalized error visible for retry.
    }
  };

  const startAgain = () => {
    setResult(undefined);
    setAttachment(undefined);
    setAttachmentError('');
    submitSupport.reset();
    submitFeedback.reset();
    reset({
      subject: '',
      category: categories[0].value,
      content: '',
      contactEmail: '',
      contactPhone: '',
    });
  };

  if (result) {
    const identifier = result.referenceNumber || result.id;
    return (
      <SurfaceCard>
        <CitizenSuccessResult
          title={mode === 'SUPPORT' ? 'Đã gửi yêu cầu hỗ trợ' : citizenMessages.saved}
          subTitle={
            mode === 'SUPPORT'
              ? 'Yêu cầu đã được Backend ghi nhận và đang ở trạng thái chờ xử lý.'
              : 'Nội dung đã được chuyển tới bộ phận phụ trách.'
          }
          trackingCode={identifier}
          trackingLabel={result.referenceNumber ? 'Số tham chiếu' : 'Request ID'}
          onReset={startAgain}
        />
        {mode === 'SUPPORT' && (
          <div style={{ textAlign: 'center' }}>
            <Tag color="gold">{result.status === 'PENDING' ? 'Chờ xử lý' : result.status}</Tag>
          </div>
        )}
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard
      title={mode === 'SUPPORT' ? 'Nội dung yêu cầu hỗ trợ' : 'Nội dung phản ánh, kiến nghị'}
    >
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {activeMutation.isError && (
          <Alert
            closable
            showIcon
            type="error"
            title="Không thể gửi yêu cầu"
            description={getCitizenApiError(activeMutation.error)}
            onClose={() => activeMutation.reset()}
          />
        )}
        {mode === 'SUPPORT' && (
          <Alert
            showIcon
            type="info"
            title="Gửi trực tiếp đến Backend"
            description="Phiên bản tích hợp này không gửi tệp đính kèm. Thông tin liên hệ được lấy từ tài khoản đang đăng nhập."
          />
        )}
        <form onSubmit={handleSubmit(submit)} noValidate>
          <Form layout="vertical" component={false}>
            <Row gutter={16}>
              <Col xs={24} md={15}>
                <Form.Item
                  label="Tiêu đề"
                  htmlFor={`${mode.toLowerCase()}-request-subject`}
                  required
                  validateStatus={errors.subject ? 'error' : undefined}
                  help={errors.subject?.message}
                >
                  <Controller
                    name="subject"
                    control={control}
                    render={({ field }) => (
                      <Input
                        {...field}
                        id={`${mode.toLowerCase()}-request-subject`}
                        maxLength={200}
                        placeholder="Tóm tắt nội dung cần gửi"
                      />
                    )}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={9}>
                <Form.Item
                  label="Nhóm nội dung"
                  htmlFor={`${mode.toLowerCase()}-request-category`}
                  required
                  validateStatus={errors.category ? 'error' : undefined}
                  help={errors.category?.message}
                >
                  <Controller
                    name="category"
                    control={control}
                    render={({ field }) => (
                      <Select
                        {...field}
                        id={`${mode.toLowerCase()}-request-category`}
                        options={categories}
                      />
                    )}
                  />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item
                  label="Nội dung chi tiết"
                  htmlFor={`${mode.toLowerCase()}-request-content`}
                  required
                  validateStatus={errors.content ? 'error' : undefined}
                  help={errors.content?.message}
                >
                  <Controller
                    name="content"
                    control={control}
                    render={({ field }) => (
                      <Input.TextArea
                        {...field}
                        id={`${mode.toLowerCase()}-request-content`}
                        rows={7}
                        maxLength={3000}
                        showCount
                        placeholder="Mô tả rõ vấn đề và hỗ trợ mong muốn"
                      />
                    )}
                  />
                </Form.Item>
              </Col>
              {mode === 'FEEDBACK' && (
                <>
                  <Col xs={24} md={12}>
                    <Form.Item
                      label="Email liên hệ"
                      htmlFor="feedback-request-email"
                      validateStatus={errors.contactEmail ? 'error' : undefined}
                      help={errors.contactEmail?.message}
                    >
                      <Controller
                        name="contactEmail"
                        control={control}
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="feedback-request-email"
                            type="email"
                            autoComplete="email"
                          />
                        )}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={12}>
                    <Form.Item
                      label="Số điện thoại liên hệ"
                      htmlFor="feedback-request-phone"
                      validateStatus={errors.contactPhone ? 'error' : undefined}
                      help={errors.contactPhone?.message}
                    >
                      <Controller
                        name="contactPhone"
                        control={control}
                        render={({ field }) => (
                          <Input
                            {...field}
                            id="feedback-request-phone"
                            inputMode="tel"
                            autoComplete="tel"
                          />
                        )}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24}>
                    <Form.Item
                      label="Tệp đính kèm"
                      validateStatus={attachmentError ? 'error' : undefined}
                      help={attachmentError || 'PDF, JPG hoặc PNG; tối đa 10 MB.'}
                    >
                      <Upload.Dragger {...uploadProps} disabled={activeMutation.isPending}>
                        <p className="ant-upload-drag-icon">
                          <InboxOutlined />
                        </p>
                        <p className="ant-upload-text">Nhấn hoặc kéo thả tệp vào đây</p>
                      </Upload.Dragger>
                    </Form.Item>
                  </Col>
                </>
              )}
            </Row>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined />}
              loading={activeMutation.isPending}
              disabled={activeMutation.isPending}
            >
              Gửi yêu cầu
            </Button>
          </Form>
        </form>
      </Space>
    </SurfaceCard>
  );
}
