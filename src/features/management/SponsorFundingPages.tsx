import { EyeOutlined, PlusOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Col, Descriptions, Row, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { FundingAllocation, FundingRecord, Sponsor } from '../../shared/types/domain';
import { PageError, PageLoading } from '../../shared/components/AsyncStates';
import { PageTitle, StatusTag, SurfaceCard } from '../../shared/components/PageElements';
import { managementApi } from './api';
import { ResourcePage } from './components/ResourcePage';
import { SmartFormModal, type SmartField } from './components/SmartFormModal';
import { formatCurrency, formatDate, sponsorTypeLabel } from './format';
import { useAuth } from '../auth/AuthContext';
import { hasPermission } from '../../shared/permissions/authorization';

const sponsorFields: SmartField[] = [
  { name: 'name', label: 'Tên nhà tài trợ', required: true },
  {
    name: 'type',
    label: 'Loại hình',
    type: 'select',
    required: true,
    options: [
      { value: 'INDIVIDUAL', label: 'Cá nhân' },
      { value: 'ORGANIZATION', label: 'Tổ chức' },
      { value: 'GOVERNMENT', label: 'Cơ quan nhà nước' },
    ],
  },
  { name: 'organizationIdentity', label: 'Mã số tổ chức/Cá nhân' },
  { name: 'contactName', label: 'Người liên hệ', required: true },
  { name: 'phone', label: 'Số điện thoại', required: true },
  { name: 'email', label: 'Email', required: true },
  { name: 'address', label: 'Địa chỉ', required: true },
];

export function SponsorsPage() {
  const columns: ColumnsType<Sponsor & Record<string, unknown>> = [
    { title: 'Mã', dataIndex: 'code', width: 130 },
    { title: 'Tên nhà tài trợ', dataIndex: 'name' },
    { title: 'Loại', dataIndex: 'type', responsive: ['md'], render: sponsorTypeLabel },
    { title: 'Người liên hệ', dataIndex: 'contactName', responsive: ['lg'] },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (value: string) => <StatusTag status={value} />,
    },
    {
      title: 'Thao tác',
      render: (_, item) => (
        <Link to={`/management/sponsors/${item.id}`}>
          <Button type="link" icon={<EyeOutlined />}>
            Xem
          </Button>
        </Link>
      ),
    },
  ];
  return (
    <ResourcePage
      title="Nhà tài trợ"
      subtitle="Quản lý hồ sơ liên hệ và lịch sử đóng góp của các nguồn hỗ trợ."
      endpoint="/sponsors"
      queryKey="sponsors"
      columns={columns}
      searchableFields={['code', 'name', 'contactName']}
      createLabel="Thêm nhà tài trợ"
      createFields={sponsorFields}
      createSuccessMessage="Thêm nhà tài trợ thành công."
      createPermission="SPONSOR_MANAGE"
    />
  );
}

export function SponsorDetailPage() {
  const { sponsorId = '' } = useParams();
  const { user } = useAuth();
  const client = useQueryClient();
  const [edit, setEdit] = useState(false);
  const query = useQuery({
    queryKey: ['sponsor', sponsorId],
    queryFn: () => managementApi.detail<Sponsor>('/sponsors', sponsorId),
  });
  const funding = useQuery({
    queryKey: ['funding', 'sponsor', sponsorId],
    queryFn: () => managementApi.list<FundingRecord>('/funding', { sponsorId }),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.update('/sponsors', sponsorId, values),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['sponsor', sponsorId] });
      await client.invalidateQueries({ queryKey: ['sponsors'] });
    },
  });
  if (query.isLoading) return <PageLoading />;
  if (query.isError || !query.data) return <PageError onRetry={() => void query.refetch()} />;
  const item = query.data;
  const canManage = Boolean(user && hasPermission(user, 'SPONSOR_MANAGE'));
  return (
    <>
      <PageTitle
        back
        title={item.name}
        subtitle={`Hồ sơ nhà tài trợ ${item.code}`}
        extra={
          canManage ? <Button onClick={() => setEdit(true)}>Cập nhật liên hệ</Button> : undefined
        }
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <SurfaceCard title="Thông tin nhà tài trợ">
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="Loại hình">{sponsorTypeLabel(item.type)}</Descriptions.Item>
              <Descriptions.Item label="Người liên hệ">{item.contactName}</Descriptions.Item>
              <Descriptions.Item label="Điện thoại">{item.phone}</Descriptions.Item>
              <Descriptions.Item label="Email">{item.email}</Descriptions.Item>
              <Descriptions.Item label="Địa chỉ">{item.address}</Descriptions.Item>
              <Descriptions.Item label="Trạng thái">
                <StatusTag status={item.status} />
              </Descriptions.Item>
            </Descriptions>
          </SurfaceCard>
        </Col>
        <Col xs={24} lg={14}>
          <SurfaceCard title="Các khoản tài trợ">
            <Table
              rowKey="id"
              size="small"
              loading={funding.isLoading}
              dataSource={funding.data ?? []}
              columns={[
                { title: 'Mã', dataIndex: 'code' },
                { title: 'Mục đích', dataIndex: 'purpose' },
                {
                  title: 'Giá trị',
                  dataIndex: 'amount',
                  align: 'right',
                  render: (value: number) => formatCurrency(value),
                },
                { title: 'Ngày nhận', dataIndex: 'receivedDate', render: formatDate },
              ]}
              pagination={false}
            />
          </SurfaceCard>
        </Col>
      </Row>
      {canManage && (
        <SmartFormModal
          open={edit}
          title="Cập nhật nhà tài trợ"
          fields={sponsorFields.filter((field) => ['name', 'phone', 'email'].includes(field.name))}
          initialValues={{ name: item.name, phone: item.phone, email: item.email }}
          loading={mutation.isPending}
          successMessage="Cập nhật nhà tài trợ thành công."
          onCancel={() => setEdit(false)}
          onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
        />
      )}
    </>
  );
}

const fundingFields: SmartField[] = [
  { name: 'sourceName', label: 'Tên nguồn kinh phí', required: true },
  { name: 'sponsorId', label: 'Mã nhà tài trợ' },
  { name: 'amount', label: 'Số tiền', type: 'number', required: true, min: 1 },
  { name: 'receivedDate', label: 'Ngày tiếp nhận', type: 'date', required: true },
  { name: 'purpose', label: 'Mục đích sử dụng', type: 'textarea', required: true },
  { name: 'evidenceName', label: 'Tên chứng từ', required: true },
];

export function FundingPage() {
  const sponsors = useQuery({
    queryKey: ['sponsors'],
    queryFn: () => managementApi.list<Sponsor>('/sponsors'),
  });
  const columns: ColumnsType<FundingRecord & Record<string, unknown>> = [
    { title: 'Mã', dataIndex: 'code' },
    { title: 'Nguồn', dataIndex: 'sourceName' },
    {
      title: 'Giá trị',
      dataIndex: 'amount',
      align: 'right',
      render: (value: number) => formatCurrency(value),
    },
    {
      title: 'Số dư khả dụng',
      dataIndex: 'availableBalance',
      align: 'right',
      render: (value: number) => formatCurrency(value),
    },
    { title: 'Ngày nhận', dataIndex: 'receivedDate', render: formatDate },
    {
      title: 'Trạng thái',
      dataIndex: 'receiptStatus',
      render: (value: string) => <StatusTag status={value} />,
    },
  ];
  const fields = fundingFields.map((field) =>
    field.name === 'sponsorId'
      ? {
          ...field,
          type: 'select' as const,
          options: (sponsors.data ?? []).map((item) => ({ value: item.id, label: item.name })),
        }
      : field,
  );
  return (
    <ResourcePage
      title="Nguồn kinh phí hỗ trợ"
      subtitle="Ghi nhận khoản tài trợ, chứng từ và kiểm soát số dư có thể phân bổ."
      endpoint="/funding"
      queryKey="funding"
      columns={columns}
      searchableFields={['code', 'sourceName', 'purpose']}
      createLabel="Ghi nhận kinh phí"
      createFields={fields}
      createSuccessMessage="Ghi nhận nguồn kinh phí thành công."
      createPermission="FUNDING_RECORD_CREATE"
    />
  );
}

export function AllocationsPage() {
  const { message } = App.useApp();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const funding = useQuery({
    queryKey: ['funding'],
    queryFn: () => managementApi.list<FundingRecord>('/funding'),
  });
  const beneficiaries = useQuery({
    queryKey: ['beneficiaries'],
    queryFn: () =>
      managementApi.list<{ id: string; code: string; fullName: string }>('/beneficiaries'),
  });
  const allocations = useQuery({
    queryKey: ['funding-allocations'],
    queryFn: () => managementApi.list<FundingAllocation>('/funding-allocations'),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.postAction(
        '/funding/' + String(values.fundingRecordId) + '/allocations',
        values,
      ),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['funding-allocations'] });
      await client.invalidateQueries({ queryKey: ['funding'] });
    },
  });
  const fields: SmartField[] = [
    {
      name: 'fundingRecordId',
      label: 'Nguồn kinh phí',
      type: 'select',
      required: true,
      options: (funding.data ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} · ${formatCurrency(item.availableBalance)}`,
      })),
    },
    {
      name: 'beneficiaryId',
      label: 'Đối tượng hưởng',
      type: 'select',
      options: (beneficiaries.data ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} · ${item.fullName}`,
      })),
    },
    { name: 'programName', label: 'Hoặc tên chương trình' },
    { name: 'amount', label: 'Số tiền phân bổ', type: 'number', required: true, min: 1 },
    { name: 'purpose', label: 'Mục đích', type: 'textarea', required: true },
    { name: 'allocationDate', label: 'Ngày phân bổ', type: 'date', required: true },
  ];
  return (
    <>
      <PageTitle
        title="Phân bổ kinh phí"
        subtitle="Kiểm tra số dư và phân bổ cho đối tượng hoặc chương trình cụ thể."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tạo phân bổ
          </Button>
        }
      />
      <SurfaceCard>
        <Table
          rowKey="id"
          loading={allocations.isLoading}
          dataSource={allocations.data ?? []}
          columns={[
            { title: 'Nguồn kinh phí', dataIndex: 'fundingRecordId' },
            {
              title: 'Đối tượng/Chương trình',
              render: (_, item) => item.beneficiaryId ?? item.programName ?? '—',
            },
            { title: 'Mục đích', dataIndex: 'purpose' },
            { title: 'Giá trị', dataIndex: 'amount', align: 'right', render: formatCurrency },
            { title: 'Ngày', dataIndex: 'allocationDate', render: formatDate },
          ]}
        />
      </SurfaceCard>
      <SmartFormModal
        open={open}
        title="Tạo phân bổ kinh phí"
        fields={fields}
        loading={mutation.isPending}
        successMessage="Phân bổ kinh phí thành công."
        onCancel={() => setOpen(false)}
        onSubmit={async (values) => {
          if (!values.beneficiaryId && !values.programName) {
            message.error('Vui lòng chọn đối tượng hoặc nhập tên chương trình.');
            throw new Error('Thiếu đối tượng nhận phân bổ');
          }
          await mutation.mutateAsync(values);
        }}
      />
    </>
  );
}
