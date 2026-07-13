import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Col, Form, InputNumber, Radio, Row, Select, Space, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { CitizenError, CitizenLoading } from '../components/CitizenCommon';
import { usePolicies } from '../hooks';
import { formatCurrency } from '../utils';

const eligibilitySchema = z.object({
  policyId: z.string().min(1, 'Vui lòng chọn chính sách.'),
  residenceConfirmed: z.boolean({ error: 'Vui lòng chọn câu trả lời.' }),
  targetGroupConfirmed: z.boolean({ error: 'Vui lòng chọn câu trả lời.' }),
  noDuplicateApplication: z.boolean({ error: 'Vui lòng chọn câu trả lời.' }),
  monthlyIncome: z.number().min(0, 'Thu nhập không được âm.'),
});

type EligibilityForm = z.infer<typeof eligibilitySchema>;

export function EligibilityPage() {
  const [searchParams] = useSearchParams();
  const policies = usePolicies({ page: 1, pageSize: 100 });
  const [result, setResult] = useState<{ eligible: boolean; policyId: string }>();
  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EligibilityForm>({
    resolver: zodResolver(eligibilitySchema),
    defaultValues: {
      policyId: searchParams.get('policyId') ?? '',
      monthlyIncome: 0,
    },
  });
  const selectedPolicyId = watch('policyId');
  const selectedPolicy = useMemo(
    () => policies.data?.items.find((policy) => policy.id === selectedPolicyId),
    [policies.data?.items, selectedPolicyId],
  );

  const checkEligibility = (values: EligibilityForm) => {
    const policy = policies.data?.items.find((item) => item.id === values.policyId);
    const incomeMatches = !policy?.incomeLimit || values.monthlyIncome <= policy.incomeLimit;
    setResult({
      eligible:
        values.residenceConfirmed &&
        values.targetGroupConfirmed &&
        values.noDuplicateApplication &&
        incomeMatches,
      policyId: values.policyId,
    });
  };

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <PageTitle
        title="Kiểm tra điều kiện hưởng"
        subtitle="Tự đánh giá sơ bộ trước khi chuẩn bị và nộp hồ sơ."
      />

      <Alert
        showIcon
        type="info"
        title="Kết quả chỉ mang tính tham khảo"
        description="Việc đủ điều kiện chính thức được xác định sau khi hồ sơ và giấy tờ được thẩm định."
      />

      {policies.isLoading && <CitizenLoading rows={8} />}
      {policies.isError && (
        <CitizenError error={policies.error} onRetry={() => void policies.refetch()} />
      )}
      {policies.data && (
        <Row gutter={[20, 20]}>
          <Col xs={24} lg={15}>
            <SurfaceCard title="Bộ câu hỏi sơ bộ">
              <form onSubmit={handleSubmit(checkEligibility)} noValidate>
                <Form layout="vertical" component={false}>
                  <Form.Item
                    label="Chính sách cần kiểm tra"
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
                          placeholder="Chọn chính sách"
                          options={policies.data.items.map((policy) => ({
                            value: policy.id,
                            label: `${policy.code} – ${policy.title}`,
                          }))}
                          onChange={(value) => {
                            field.onChange(value);
                            setResult(undefined);
                          }}
                        />
                      )}
                    />
                  </Form.Item>

                  {selectedPolicy && (
                    <Alert
                      style={{ marginBottom: 20 }}
                      title={selectedPolicy.title}
                      description={
                        <Space direction="vertical" size={4}>
                          <span>Đối tượng: {selectedPolicy.targetGroup}</span>
                          {selectedPolicy.incomeLimit && (
                            <span>
                              Ngưỡng thu nhập tham chiếu:{' '}
                              {formatCurrency(selectedPolicy.incomeLimit)}/tháng
                            </span>
                          )}
                        </Space>
                      }
                    />
                  )}

                  {[
                    {
                      name: 'residenceConfirmed' as const,
                      label: 'Bạn đang cư trú tại địa bàn áp dụng của chính sách?',
                    },
                    {
                      name: 'targetGroupConfirmed' as const,
                      label: 'Bạn thuộc nhóm đối tượng được nêu trong chính sách?',
                    },
                    {
                      name: 'noDuplicateApplication' as const,
                      label: 'Bạn chưa có hồ sơ đang xử lý cho chính sách này?',
                    },
                  ].map((question) => (
                    <Form.Item
                      key={question.name}
                      label={question.label}
                      required
                      validateStatus={errors[question.name] ? 'error' : undefined}
                      help={errors[question.name]?.message}
                    >
                      <Controller
                        name={question.name}
                        control={control}
                        render={({ field }) => (
                          <Radio.Group
                            value={field.value}
                            onChange={(event) => {
                              field.onChange(event.target.value);
                              setResult(undefined);
                            }}
                          >
                            <Radio value={true}>Có</Radio>
                            <Radio value={false}>Không</Radio>
                          </Radio.Group>
                        )}
                      />
                    </Form.Item>
                  ))}

                  <Form.Item
                    label="Tổng thu nhập bình quân hộ gia đình mỗi tháng"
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
                          onChange={(value) => {
                            field.onChange(value ?? 0);
                            setResult(undefined);
                          }}
                        />
                      )}
                    />
                  </Form.Item>

                  <Button type="primary" htmlType="submit" loading={isSubmitting}>
                    Kiểm tra điều kiện
                  </Button>
                </Form>
              </form>
            </SurfaceCard>
          </Col>

          <Col xs={24} lg={9}>
            <SurfaceCard title="Kết quả đánh giá">
              {!result ? (
                <Typography.Paragraph type="secondary">
                  Hoàn thành bộ câu hỏi để nhận khuyến nghị bước tiếp theo.
                </Typography.Paragraph>
              ) : result.eligible ? (
                <Alert
                  showIcon
                  type="success"
                  title="Bạn có thể phù hợp với chính sách"
                  description={
                    <Space direction="vertical" size={12}>
                      <span>
                        Hãy kiểm tra danh mục giấy tờ và nộp hồ sơ để được thẩm định chính thức.
                      </span>
                      <Button type="primary">
                        <Link to={`/citizen/applications/new?policyId=${result.policyId}`}>
                          Bắt đầu nộp hồ sơ
                        </Link>
                      </Button>
                    </Space>
                  }
                />
              ) : (
                <Alert
                  showIcon
                  type="warning"
                  title="Có thể chưa phù hợp"
                  description={
                    <Space direction="vertical" size={12}>
                      <span>
                        Bạn có thể xem chính sách khác hoặc gửi yêu cầu để được hướng dẫn thêm.
                      </span>
                      <Space wrap>
                        <Button>
                          <Link to="/citizen/policies">Xem chính sách khác</Link>
                        </Button>
                        <Button>
                          <Link to="/citizen/support">Yêu cầu hỗ trợ</Link>
                        </Button>
                      </Space>
                    </Space>
                  }
                />
              )}
            </SurfaceCard>
          </Col>
        </Row>
      )}
    </Space>
  );
}
