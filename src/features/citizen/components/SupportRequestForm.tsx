import { InboxOutlined, SendOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Col, Form, Input, message, Row, Select, Space, Upload } from 'antd';
import type { UploadFile, UploadProps } from 'antd';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { SurfaceCard } from '../../../shared/components/PageElements';
import { useSubmitSupport } from '../hooks';
import type { SupportRequestResult } from '../types';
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

const SUPPORT_CATEGORIES = [
  { value: 'APPLICATION_GUIDANCE', label: 'Hướng dẫn nộp và theo dõi hồ sơ' },
  { value: 'POLICY_INFORMATION', label: 'Thông tin chính sách' },
  { value: 'TECHNICAL_SUPPORT', label: 'Hỗ trợ kỹ thuật' },
  { value: 'OTHER_SUPPORT', label: 'Hỗ trợ khác' },
];

const FEEDBACK_CATEGORIES = [
  { value: 'FEEDBACK', label: 'Phản ánh' },
  { value: 'COMPLAINT', label: 'Kiến nghị' },
  { value: 'RECOMMENDATION', label: 'Đề xuất cải tiến' },
];

export function SupportRequestForm({ mode }: { mode: 'SUPPORT' | 'FEEDBACK' }) {
  const submitRequest = useSubmitSupport();
  const [attachment, setAttachment] = useState<UploadFile>();
  const [attachmentError, setAttachmentError] = useState('');
  const [result, setResult] = useState<SupportRequestResult>();
  const categories = mode === 'SUPPORT' ? SUPPORT_CATEGORIES : FEEDBACK_CATEGORIES;
  const {
    control,
    handleSubmit,
    reset,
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
      const created = await submitRequest.mutateAsync({
        ...values,
        category:
          mode === 'SUPPORT'
            ? 'SUPPORT'
            : values.category === 'COMPLAINT'
              ? 'COMPLAINT'
              : 'FEEDBACK',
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
      // Error stays visible and the form is preserved for retry.
    }
  };

  const startAgain = () => {
    setResult(undefined);
    setAttachment(undefined);
    setAttachmentError('');
    submitRequest.reset();
    reset({
      subject: '',
      category: categories[0].value,
      content: '',
      contactEmail: '',
      contactPhone: '',
    });
  };

  if (result) {
    return (
      <SurfaceCard>
        <CitizenSuccessResult
          title={citizenMessages.saved}
          subTitle="Yêu cầu đã được chuyển tới bộ phận phụ trách. Vui lòng lưu mã theo dõi."
          trackingCode={result.trackingCode}
          onReset={startAgain}
        />
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard
      title={mode === 'SUPPORT' ? 'Nội dung yêu cầu hỗ trợ' : 'Nội dung phản ánh, kiến nghị'}
    >
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {submitRequest.isError && (
          <Alert
            closable
            showIcon
            type="error"
            title="Không thể gửi yêu cầu"
            description={getCitizenApiError(submitRequest.error)}
            onClose={() => submitRequest.reset()}
          />
        )}
        <form onSubmit={handleSubmit(submit)} noValidate>
          <Form layout="vertical" component={false}>
            <Row gutter={16}>
              <Col xs={24} md={15}>
                <Form.Item
                  label="Tiêu đề"
                  required
                  validateStatus={errors.subject ? 'error' : undefined}
                  help={errors.subject?.message}
                >
                  <Controller
                    name="subject"
                    control={control}
                    render={({ field }) => (
                      <Input {...field} maxLength={200} placeholder="Tóm tắt nội dung cần gửi" />
                    )}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={9}>
                <Form.Item
                  label="Nhóm nội dung"
                  required
                  validateStatus={errors.category ? 'error' : undefined}
                  help={errors.category?.message}
                >
                  <Controller
                    name="category"
                    control={control}
                    render={({ field }) => <Select {...field} options={categories} />}
                  />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item
                  label="Nội dung chi tiết"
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
                        rows={7}
                        maxLength={3000}
                        showCount
                        placeholder="Mô tả rõ vấn đề, mã hồ sơ (nếu có) và hỗ trợ mong muốn"
                      />
                    )}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  label="Email liên hệ"
                  validateStatus={errors.contactEmail ? 'error' : undefined}
                  help={errors.contactEmail?.message}
                >
                  <Controller
                    name="contactEmail"
                    control={control}
                    render={({ field }) => <Input {...field} type="email" autoComplete="email" />}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  label="Số điện thoại liên hệ"
                  validateStatus={errors.contactPhone ? 'error' : undefined}
                  help={errors.contactPhone?.message}
                >
                  <Controller
                    name="contactPhone"
                    control={control}
                    render={({ field }) => <Input {...field} inputMode="tel" autoComplete="tel" />}
                  />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item
                  label="Tệp đính kèm"
                  validateStatus={attachmentError ? 'error' : undefined}
                  help={attachmentError || 'PDF, JPG hoặc PNG; tối đa 10 MB.'}
                >
                  <Upload.Dragger {...uploadProps} disabled={submitRequest.isPending}>
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">Nhấn hoặc kéo thả tệp vào đây</p>
                  </Upload.Dragger>
                </Form.Item>
              </Col>
            </Row>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SendOutlined />}
              loading={submitRequest.isPending}
              disabled={submitRequest.isPending}
            >
              Gửi yêu cầu
            </Button>
          </Form>
        </form>
      </Space>
    </SurfaceCard>
  );
}
