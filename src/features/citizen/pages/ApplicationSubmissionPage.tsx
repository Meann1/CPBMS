import { InboxOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  List,
  message,
  Row,
  Select,
  Space,
  Upload,
} from 'antd';
import type { UploadFile, UploadProps } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { CitizenError, CitizenLoading } from '../components/CitizenCommon';
import {
  useApplication,
  useCreateApplication,
  usePolicies,
  useTransitionApplication,
  useUpdateApplication,
} from '../hooks';
import type { CreateApplicationPayload } from '../types';
import { citizenMessages, getCitizenApiError, isAllowedUpload } from '../utils';

const applicationSchema = z.object({
  policyId: z.string().min(1, 'Vui lòng chọn chính sách.'),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.'),
  citizenId: z.string().trim().min(1, 'Vui lòng nhập số định danh cá nhân.'),
  dateOfBirth: z.string().min(1, 'Vui lòng chọn ngày sinh.'),
  phone: z.string().trim().min(1, 'Vui lòng nhập số điện thoại.'),
  email: z.union([z.literal(''), z.email('Email không hợp lệ.')]),
  address: z.string().trim().min(5, 'Vui lòng nhập địa chỉ đầy đủ.'),
  householdSize: z.number().int().min(1, 'Số thành viên phải lớn hơn 0.'),
  monthlyIncome: z.number().min(0, 'Thu nhập không được âm.'),
  householdNote: z.string().max(1000, 'Nội dung không được quá 1.000 ký tự.').optional(),
});

type ApplicationForm = z.infer<typeof applicationSchema>;

type DraftUploadFile = UploadFile & {
  uploadedAt?: string;
  required?: boolean;
  ocrStatus?: string;
};

function fileMetadata(fileList: DraftUploadFile[]) {
  return fileList.map((file) => ({
    id: file.uid,
    name: file.name,
    fileName: file.name,
    type: file.type ?? file.originFileObj?.type ?? 'application/octet-stream',
    size: file.size ?? file.originFileObj?.size ?? 0,
    url: file.url,
    uploadedAt: file.uploadedAt,
    required: file.required,
    ocrStatus: file.ocrStatus,
  }));
}

export function ApplicationSubmissionPage() {
  const { id: applicationId } = useParams();
  const isEditing = Boolean(applicationId);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [fileList, setFileList] = useState<DraftUploadFile[]>([]);
  const [fileError, setFileError] = useState('');
  const [submitMode, setSubmitMode] = useState<'DRAFT' | 'SUBMIT'>('SUBMIT');
  const policies = usePolicies({ page: 1, pageSize: 100 });
  const createApplication = useCreateApplication();
  const draftApplication = useApplication(applicationId);
  const updateApplication = useUpdateApplication(applicationId ?? '');
  const transitionApplication = useTransitionApplication(applicationId ?? '');
  const {
    control,
    getValues,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ApplicationForm>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      policyId: searchParams.get('policyId') ?? '',
      fullName: '',
      citizenId: '',
      dateOfBirth: '',
      phone: '',
      email: '',
      address: '',
      householdSize: 1,
      monthlyIncome: 0,
      householdNote: '',
    },
  });

  useEffect(() => {
    const draft = draftApplication.data;
    if (!applicationId || !draft || draft.status !== 'DRAFT') return;
    reset({
      policyId: draft.policyId,
      fullName: draft.applicantName ?? '',
      citizenId: draft.citizenId ?? '',
      dateOfBirth: draft.dateOfBirth ?? '',
      phone: draft.phone ?? '',
      email: draft.email ?? '',
      address: draft.address ?? '',
      householdSize: draft.householdSize ?? 1,
      monthlyIncome: draft.monthlyIncome ?? 0,
      householdNote: draft.householdNote ?? '',
    });
    setFileList(
      draft.documents.map((document) => ({
        uid: document.id,
        name: document.fileName || document.name,
        type: document.type,
        size: document.size,
        url: document.url,
        status: 'done',
        uploadedAt: document.uploadedAt,
        required: document.required,
        ocrStatus: document.status,
      })),
    );
  }, [applicationId, draftApplication.data, reset]);

  const policyId = watch('policyId');
  const selectedPolicy = policies.data?.items.find((policy) => policy.id === policyId);

  const uploadProps: UploadProps = {
    multiple: true,
    accept: '.pdf,.jpg,.jpeg,.png',
    fileList,
    beforeUpload: (file) => {
      if (!isAllowedUpload(file)) {
        message.error(citizenMessages.invalidFile);
        setFileError(citizenMessages.invalidFile);
        return Upload.LIST_IGNORE;
      }
      setFileError('');
      return false;
    },
    onChange: ({ fileList: nextFiles }) => {
      setFileList(nextFiles);
      if (nextFiles.length) setFileError('');
    },
  };

  const buildPayload = (
    values: Partial<ApplicationForm>,
    mode: 'DRAFT' | 'SUBMIT',
  ): CreateApplicationPayload => ({
    policyId: values.policyId ?? '',
    applicantName: values.fullName,
    fullName: values.fullName,
    citizenId: values.citizenId,
    dateOfBirth: values.dateOfBirth,
    phone: values.phone,
    email: values.email,
    address: values.address,
    householdSize: values.householdSize,
    monthlyIncome: values.monthlyIncome,
    householdNote: values.householdNote,
    submissionChannel: 'ONLINE',
    documents: fileMetadata(fileList),
    mode,
  });

  const persist = async (values: Partial<ApplicationForm>, mode: 'DRAFT' | 'SUBMIT') => {
    if (!values.policyId) {
      message.error('Vui lòng chọn chính sách.');
      return;
    }
    if (mode === 'SUBMIT' && selectedPolicy?.requiredDocuments.length && !fileList.length) {
      setFileError(citizenMessages.missingDocuments);
      message.error(citizenMessages.missingDocuments);
      return;
    }
    setSubmitMode(mode);
    try {
      const payload = buildPayload(values, mode);
      const savedApplication = isEditing
        ? await updateApplication.mutateAsync(payload)
        : await createApplication.mutateAsync(payload);
      const application =
        isEditing && mode === 'SUBMIT'
          ? await transitionApplication.mutateAsync({ action: 'SUBMIT_APPLICATION' })
          : savedApplication;
      message.success(mode === 'DRAFT' ? citizenMessages.draftSaved : citizenMessages.submitted);
      navigate(
        application.id ? `/citizen/applications/${application.id}` : '/citizen/applications',
      );
    } catch {
      // The mutation error is rendered below, retaining all form values for correction/retry.
    }
  };

  if (policies.isLoading || (isEditing && draftApplication.isLoading)) {
    return <CitizenLoading rows={10} />;
  }
  if (policies.isError || (isEditing && draftApplication.isError)) {
    const error = policies.error ?? draftApplication.error;
    return (
      <CitizenError
        error={error}
        onRetry={() => void (policies.isError ? policies.refetch() : draftApplication.refetch())}
      />
    );
  }
  if (isEditing && draftApplication.data?.status !== 'DRAFT') {
    return (
      <Space direction="vertical" size={20} style={{ width: '100%' }}>
        <PageTitle back title="Chỉnh sửa bản nháp" />
        <Alert
          showIcon
          type="warning"
          title="Hồ sơ không còn ở trạng thái bản nháp"
          description="Chỉ hồ sơ DRAFT mới được phép chỉnh sửa hoặc gửi sang bước tiếp nhận."
          action={
            <Button onClick={() => navigate(`/citizen/applications/${applicationId}`)}>
              Xem hồ sơ
            </Button>
          }
        />
      </Space>
    );
  }

  const operationError =
    createApplication.error ?? updateApplication.error ?? transitionApplication.error;
  const isPending =
    createApplication.isPending || updateApplication.isPending || transitionApplication.isPending;

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        back
        title={isEditing ? 'Chỉnh sửa bản nháp' : 'Nộp hồ sơ chính sách'}
        subtitle={
          isEditing
            ? 'Cập nhật thông tin đã lưu, sau đó tiếp tục lưu nháp hoặc gửi hồ sơ.'
            : 'Nhập đầy đủ thông tin và tải lên giấy tờ theo danh mục của chính sách.'
        }
      />

      {operationError && (
        <Alert
          closable
          showIcon
          type="error"
          title={submitMode === 'DRAFT' ? 'Không thể lưu bản nháp' : 'Không thể nộp hồ sơ'}
          description={getCitizenApiError(operationError)}
          onClose={() => {
            createApplication.reset();
            updateApplication.reset();
            transitionApplication.reset();
          }}
        />
      )}

      <form onSubmit={handleSubmit((values) => persist(values, 'SUBMIT'))} noValidate>
        <Form component={false} layout="vertical">
          <Row gutter={[20, 20]}>
            <Col xs={24} xl={16}>
              <Space direction="vertical" size={20} style={{ width: '100%' }}>
                <SurfaceCard title="Chính sách đăng ký">
                  <Form.Item
                    label="Chính sách"
                    required
                    validateStatus={errors.policyId ? 'error' : undefined}
                    help={errors.policyId?.message}
                  >
                    <Controller
                      name="policyId"
                      control={control}
                      render={({ field }) => (
                        <Select
                          {...field}
                          showSearch
                          optionFilterProp="label"
                          placeholder="Chọn chính sách đang công khai"
                          options={policies.data?.items.map((policy) => ({
                            value: policy.id,
                            label: `${policy.code} – ${policy.title}`,
                          }))}
                        />
                      )}
                    />
                  </Form.Item>
                  {selectedPolicy && (
                    <Alert
                      type="info"
                      showIcon
                      title={selectedPolicy.title}
                      description={
                        selectedPolicy.summary || `Đối tượng: ${selectedPolicy.targetGroup}`
                      }
                    />
                  )}
                </SurfaceCard>

                <SurfaceCard title="Thông tin người được đăng ký">
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Họ và tên"
                        required
                        validateStatus={errors.fullName ? 'error' : undefined}
                        help={errors.fullName?.message}
                      >
                        <Controller
                          name="fullName"
                          control={control}
                          render={({ field }) => (
                            <Input {...field} autoComplete="name" placeholder="Nguyễn Văn A" />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Số định danh cá nhân"
                        required
                        validateStatus={errors.citizenId ? 'error' : undefined}
                        help={errors.citizenId?.message}
                      >
                        <Controller
                          name="citizenId"
                          control={control}
                          render={({ field }) => (
                            <Input {...field} inputMode="numeric" autoComplete="off" />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Ngày sinh"
                        required
                        validateStatus={errors.dateOfBirth ? 'error' : undefined}
                        help={errors.dateOfBirth?.message}
                      >
                        <Controller
                          name="dateOfBirth"
                          control={control}
                          render={({ field }) => (
                            <DatePicker
                              value={field.value ? dayjs(field.value) : null}
                              format="DD/MM/YYYY"
                              placeholder="Chọn ngày sinh"
                              disabledDate={(date) => date.isAfter(dayjs(), 'day')}
                              style={{ width: '100%' }}
                              onChange={(date) => field.onChange(date?.format('YYYY-MM-DD') ?? '')}
                            />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Số điện thoại"
                        required
                        validateStatus={errors.phone ? 'error' : undefined}
                        help={errors.phone?.message}
                      >
                        <Controller
                          name="phone"
                          control={control}
                          render={({ field }) => (
                            <Input {...field} inputMode="tel" autoComplete="tel" />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Email"
                        validateStatus={errors.email ? 'error' : undefined}
                        help={errors.email?.message}
                      >
                        <Controller
                          name="email"
                          control={control}
                          render={({ field }) => (
                            <Input {...field} type="email" autoComplete="email" />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Số thành viên trong hộ"
                        required
                        validateStatus={errors.householdSize ? 'error' : undefined}
                        help={errors.householdSize?.message}
                      >
                        <Controller
                          name="householdSize"
                          control={control}
                          render={({ field }) => (
                            <InputNumber
                              {...field}
                              min={1}
                              precision={0}
                              style={{ width: '100%' }}
                              onChange={(value) => field.onChange(value ?? 1)}
                            />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24}>
                      <Form.Item
                        label="Địa chỉ thường trú"
                        required
                        validateStatus={errors.address ? 'error' : undefined}
                        help={errors.address?.message}
                      >
                        <Controller
                          name="address"
                          control={control}
                          render={({ field }) => (
                            <Input.TextArea {...field} rows={2} autoComplete="street-address" />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item
                        label="Tổng thu nhập hộ mỗi tháng"
                        required
                        validateStatus={errors.monthlyIncome ? 'error' : undefined}
                        help={errors.monthlyIncome?.message}
                      >
                        <Controller
                          name="monthlyIncome"
                          control={control}
                          render={({ field }) => (
                            <InputNumber
                              {...field}
                              min={0}
                              step={100000}
                              addonAfter="VNĐ"
                              style={{ width: '100%' }}
                              formatter={(value) =>
                                `${value ?? ''}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
                              }
                              parser={(value) => Number(value?.replace(/\./g, '') ?? 0)}
                              onChange={(value) => field.onChange(value ?? 0)}
                            />
                          )}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24}>
                      <Form.Item
                        label="Thông tin hoàn cảnh hộ gia đình"
                        validateStatus={errors.householdNote ? 'error' : undefined}
                        help={errors.householdNote?.message}
                      >
                        <Controller
                          name="householdNote"
                          control={control}
                          render={({ field }) => (
                            <Input.TextArea {...field} rows={4} maxLength={1000} showCount />
                          )}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                </SurfaceCard>

                <SurfaceCard title="Tải lên giấy tờ">
                  <Upload.Dragger {...uploadProps}>
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">Kéo thả tệp vào đây hoặc nhấn để chọn</p>
                    <p className="ant-upload-hint">PDF, JPG hoặc PNG; tối đa 10 MB cho mỗi tệp.</p>
                  </Upload.Dragger>
                  {fileError && (
                    <Alert style={{ marginTop: 12 }} type="error" showIcon title={fileError} />
                  )}
                </SurfaceCard>
              </Space>
            </Col>

            <Col xs={24} xl={8}>
              <Space
                direction="vertical"
                size={20}
                style={{ width: '100%' }}
                className="citizen-sticky-panel"
              >
                <SurfaceCard title="Danh mục giấy tờ">
                  {selectedPolicy?.requiredDocuments.length ? (
                    <List
                      size="small"
                      dataSource={selectedPolicy.requiredDocuments}
                      renderItem={(item) => <List.Item>{item}</List.Item>}
                    />
                  ) : (
                    <Alert
                      type="info"
                      showIcon
                      title={
                        policyId
                          ? 'Chưa có danh mục giấy tờ bắt buộc.'
                          : 'Chọn chính sách để xem danh mục giấy tờ.'
                      }
                    />
                  )}
                </SurfaceCard>
                <SurfaceCard title="Hoàn tất hồ sơ">
                  <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <Alert
                      type="warning"
                      showIcon
                      title="Kiểm tra kỹ thông tin trước khi gửi. Hồ sơ đã nộp sẽ được chuyển sang bước tiếp nhận."
                    />
                    <Button
                      block
                      icon={<SaveOutlined />}
                      loading={isPending && submitMode === 'DRAFT'}
                      disabled={isPending}
                      onClick={() => void persist(getValues(), 'DRAFT')}
                    >
                      Lưu bản nháp
                    </Button>
                    <Button
                      block
                      type="primary"
                      htmlType="submit"
                      icon={<SendOutlined />}
                      loading={isPending && submitMode === 'SUBMIT'}
                      disabled={isPending}
                    >
                      Gửi hồ sơ
                    </Button>
                  </Space>
                </SurfaceCard>
              </Space>
            </Col>
          </Row>
        </Form>
      </form>
    </Space>
  );
}
