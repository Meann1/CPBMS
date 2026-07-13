import { EditOutlined, EyeOutlined, StopOutlined, SwapOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Col, Descriptions, Modal, Row, Space, Timeline, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Beneficiary } from '../../shared/types/domain';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, StatusTag, SurfaceCard } from '../../shared/components/PageElements';
import { ResourcePage } from './components/ResourcePage';
import { SmartFormModal, type SmartField } from './components/SmartFormModal';
import { managementApi } from './api';
import { categoryLabel, formatCurrency, formatDate } from './format';
import { useAuth } from '../auth/AuthContext';
import { hasPermission } from '../../shared/permissions/authorization';

const beneficiaryFields: SmartField[] = [
  { name: 'citizenId', label: 'Số định danh', required: true },
  { name: 'fullName', label: 'Họ và tên', required: true },
  { name: 'policyId', label: 'Mã chính sách', required: true },
  {
    name: 'category',
    label: 'Nhóm đối tượng',
    type: 'select',
    required: true,
    options: [
      { value: 'NCC', label: 'Người có công' },
      { value: 'BTXH', label: 'Bảo trợ xã hội' },
      { value: 'OTHER', label: 'Khác' },
    ],
  },
  { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date', required: true },
  { name: 'address', label: 'Địa chỉ', required: true },
  { name: 'phone', label: 'Số điện thoại', required: true },
  { name: 'householdMembers', label: 'Số nhân khẩu', type: 'number', min: 1, required: true },
];

const columns: ColumnsType<Beneficiary> = [
  { title: 'Mã', dataIndex: 'code', width: 140 },
  { title: 'Họ và tên', dataIndex: 'fullName' },
  { title: 'Số định danh', dataIndex: 'citizenId', responsive: ['md'] },
  { title: 'Nhóm', dataIndex: 'category', width: 150, render: categoryLabel },
  {
    title: 'Trạng thái',
    dataIndex: 'status',
    render: (value: string) => <StatusTag status={value} />,
  },
  {
    title: 'Thao tác',
    key: 'actions',
    width: 120,
    render: (_, item) => (
      <Link to={`/management/beneficiaries/${item.id}`}>
        <Button type="link" icon={<EyeOutlined />}>
          Xem
        </Button>
      </Link>
    ),
  },
];

export function BeneficiariesPage() {
  return (
    <ResourcePage<Beneficiary & Record<string, unknown>>
      title="Đối tượng hưởng chính sách"
      subtitle="Tra cứu, cập nhật trạng thái và theo dõi lịch sử thụ hưởng."
      endpoint="/beneficiaries"
      queryKey="beneficiaries"
      columns={columns as ColumnsType<Beneficiary & Record<string, unknown>>}
      searchableFields={['code', 'fullName', 'citizenId']}
      createLabel="Thêm đối tượng"
      createTitle="Tạo hồ sơ đối tượng hưởng"
      createFields={beneficiaryFields}
      createSuccessMessage="Tạo hồ sơ đối tượng thành công."
      createPermission="BENEFICIARY_CREATE"
      transformCreate={(values) => ({ ...values, legacyDossierVerified: true })}
    />
  );
}

export function BeneficiaryDetailPage() {
  const { beneficiaryId = '' } = useParams();
  const { user } = useAuth();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const query = useQuery({
    queryKey: ['beneficiary', beneficiaryId],
    queryFn: () => managementApi.detail<Beneficiary>('/beneficiaries', beneficiaryId),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.update<Beneficiary>('/beneficiaries', beneficiaryId, values),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['beneficiary', beneficiaryId] });
      await client.invalidateQueries({ queryKey: ['beneficiaries'] });
    },
  });
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;
  const item = query.data;
  const canUpdate = Boolean(user && hasPermission(user, 'BENEFICIARY_UPDATE'));
  const canChangeStatus = Boolean(
    canUpdate && user && hasPermission(user, 'BENEFICIARY_STATUS_UPDATE'),
  );
  const canTerminate = Boolean(canChangeStatus && user && hasPermission(user, 'BENEFIT_TERMINATE'));
  const terminate = () =>
    Modal.confirm({
      title: 'Xác nhận chấm dứt hưởng',
      content: 'Trạng thái mới sẽ được ghi vào lịch sử hưởng và không thể tự động hoàn tác.',
      okText: 'Chấm dứt hưởng',
      cancelText: 'Hủy',
      okButtonProps: { danger: true },
      onOk: async () => {
        await mutation.mutateAsync({
          status: 'TERMINATED',
          reason: 'Chấm dứt theo quyết định quản lý',
          effectiveDate: new Date().toISOString().slice(0, 10),
          evidence: 'Biên bản điện tử mô phỏng',
        });
        message.success('Đã cập nhật trạng thái đối tượng.');
      },
    });
  return (
    <>
      <PageTitle
        back
        title={item.fullName}
        subtitle={`${item.code} · ${item.citizenId}`}
        extra={
          <Space>
            {canUpdate && (
              <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
                Cập nhật liên hệ
              </Button>
            )}
            {canChangeStatus && item.status !== 'TERMINATED' && (
              <Button icon={<SwapOutlined />} onClick={() => setStatusOpen(true)}>
                Cập nhật trạng thái
              </Button>
            )}
            {canTerminate && item.status !== 'TERMINATED' && (
              <Button danger icon={<StopOutlined />} onClick={terminate}>
                Chấm dứt hưởng
              </Button>
            )}
          </Space>
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <SurfaceCard title="Thông tin hồ sơ">
            <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
              <Descriptions.Item label="Trạng thái">
                <StatusTag status={item.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Nhóm đối tượng">
                {categoryLabel(item.category)}
              </Descriptions.Item>
              <Descriptions.Item label="Địa chỉ" span={2}>
                {item.address}
              </Descriptions.Item>
              <Descriptions.Item label="Điện thoại">{item.phone}</Descriptions.Item>
              <Descriptions.Item label="Số nhân khẩu">{item.householdMembers}</Descriptions.Item>
              <Descriptions.Item label="Ngày hiệu lực">
                {formatDate(item.effectiveDate)}
              </Descriptions.Item>
              <Descriptions.Item label="Nguồn hồ sơ">
                {item.sourceApplicationId ?? 'Hồ sơ giấy số hóa'}
              </Descriptions.Item>
              <Descriptions.Item label="Đã kiểm tra hồ sơ cũ">
                {item.legacyDossierVerified ? 'Đã kiểm tra' : 'Chưa kiểm tra'}
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={10}>
          <SurfaceCard title="Lịch sử hưởng">
            <Timeline
              items={item.benefitHistory.map((entry) => ({
                color: entry.type === 'TERMINATION' ? 'red' : 'blue',
                children: (
                  <div>
                    <Typography.Text strong>{entry.description}</Typography.Text>
                    {entry.amount != null && <div>{formatCurrency(entry.amount)}</div>}
                    <Typography.Text type="secondary">
                      {formatDate(entry.occurredAt)} · {entry.sourceReference}
                    </Typography.Text>
                  </div>
                ),
              }))}
            />
          </SurfaceCard>
        </Col>
      </Row>
      <SmartFormModal
        open={editOpen}
        title="Cập nhật hồ sơ đối tượng"
        fields={[
          { name: 'address', label: 'Địa chỉ', required: true },
          { name: 'phone', label: 'Số điện thoại', required: true },
        ]}
        initialValues={{ address: item.address, phone: item.phone }}
        loading={mutation.isPending}
        successMessage="Cập nhật hồ sơ thành công."
        onCancel={() => setEditOpen(false)}
        onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
      />
      <SmartFormModal
        open={statusOpen}
        title="Cập nhật trạng thái hưởng"
        fields={[
          {
            name: 'status',
            label: 'Trạng thái',
            type: 'select',
            required: true,
            options: [
              { value: 'ACTIVE', label: 'Đang hưởng' },
              { value: 'SUSPENDED', label: 'Tạm dừng' },
              { value: 'TERMINATED', label: 'Chấm dứt' },
            ],
          },
          { name: 'reason', label: 'Lý do thay đổi trạng thái', type: 'textarea', required: true },
          { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date', required: true },
          { name: 'evidence', label: 'Tài liệu căn cứ', required: true },
        ]}
        initialValues={{
          status: item.status,
          reason: '',
          effectiveDate: new Date().toISOString().slice(0, 10),
          evidence: '',
        }}
        loading={mutation.isPending}
        successMessage="Cập nhật trạng thái hưởng thành công."
        onCancel={() => setStatusOpen(false)}
        onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
      />
    </>
  );
}

export function DigitizationPage() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageTitle
        title="Số hóa hồ sơ đối tượng cũ"
        subtitle="Tạo bản ghi điện tử từ hồ sơ giấy và đánh dấu kết quả kiểm tra trước khi đưa vào quản lý."
        extra={
          <Button type="primary" onClick={() => setOpen(true)}>
            Bắt đầu số hóa
          </Button>
        }
      />
      <SurfaceCard>
        <Typography.Title level={4}>Quy trình kiểm soát bốn bước</Typography.Title>
        <Timeline
          items={[
            'Nhập thông tin nhận dạng và nhóm đối tượng',
            'Tải bản chụp hồ sơ giấy',
            'Đối chiếu thông tin, đánh dấu đã kiểm tra',
            'Lưu hồ sơ và ghi nhật ký nguồn dữ liệu',
          ].map((text, index) => ({ color: index === 0 ? 'blue' : 'gray', children: text }))}
        />
      </SurfaceCard>
      <SmartFormModal
        open={open}
        title="Số hóa hồ sơ giấy"
        fields={beneficiaryFields}
        loading={false}
        successMessage="Đã số hóa hồ sơ đối tượng."
        onCancel={() => setOpen(false)}
        onSubmit={(values) =>
          managementApi
            .create('/beneficiaries', { ...values, legacyDossierVerified: true })
            .then(() => undefined)
        }
      />
    </>
  );
}
