import { CheckOutlined, PlusOutlined, ToolOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Modal, Progress, Space, Table, Typography } from 'antd';
import { useState } from 'react';
import type {
  InboundReceipt,
  ItemAllocationPlan,
  ItemDistribution,
  Sponsor,
  SupportItem,
} from '../../shared/types/domain';
import { PageTitle, StatusTag, SurfaceCard } from '../../shared/components/PageElements';
import { managementApi } from './api';
import { ResourcePage } from './components/ResourcePage';
import { SmartFormModal, type SmartField } from './components/SmartFormModal';
import { formatDate } from './format';
import { useAuth } from '../auth/AuthContext';
import { hasPermission } from '../../shared/permissions/authorization';

export function ItemsPage() {
  return (
    <ResourcePage<SupportItem & Record<string, unknown>>
      title="Vật phẩm hỗ trợ"
      subtitle="Danh mục vật phẩm và số lượng khả dụng sau các nghiệp vụ nhập, điều chỉnh và cấp phát."
      endpoint="/items"
      queryKey="items"
      columns={[
        { title: 'Mã', dataIndex: 'code' },
        { title: 'Vật phẩm', dataIndex: 'name' },
        { title: 'Đơn vị', dataIndex: 'unit' },
        { title: 'Tình trạng', dataIndex: 'condition' },
        { title: 'Nguồn', dataIndex: 'source', responsive: ['lg'] },
        {
          title: 'Khả dụng',
          dataIndex: 'available',
          align: 'right',
          render: (value: number, item) => (
            <Space direction="vertical" size={0}>
              <Typography.Text strong>
                {value} {item.unit}
              </Typography.Text>
              <Progress
                size="small"
                showInfo={false}
                percent={item.onHand ? Math.round((value / item.onHand) * 100) : 0}
              />
            </Space>
          ),
        },
      ]}
      searchableFields={['code', 'name', 'source']}
    />
  );
}

export function ReceiptsPage() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const receipts = useQuery({
    queryKey: ['receipts'],
    queryFn: () => managementApi.list<InboundReceipt>('/inbound-receipts'),
  });
  const items = useQuery({
    queryKey: ['items'],
    queryFn: () => managementApi.list<SupportItem>('/items'),
  });
  const sponsors = useQuery({
    queryKey: ['sponsors'],
    queryFn: () => managementApi.list<Sponsor>('/sponsors'),
  });
  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.create('/inbound-receipts', values),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
  const postMutation = useMutation({
    mutationFn: (id: string) => managementApi.postAction(`/inbound-receipts/${id}/post`, {}),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['receipts'] }),
        client.invalidateQueries({ queryKey: ['items'] }),
        client.invalidateQueries({ queryKey: ['inventory'] }),
      ]);
      message.success('Đã ghi sổ phiếu nhập kho.');
    },
  });
  const fields: SmartField[] = [
    {
      name: 'itemId',
      label: 'Vật phẩm',
      type: 'select',
      required: true,
      options: (items.data ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} · ${item.name}`,
      })),
    },
    {
      name: 'sponsorId',
      label: 'Nhà tài trợ',
      type: 'select',
      options: (sponsors.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    },
    { name: 'quantity', label: 'Số lượng', type: 'number', min: 1, required: true },
    { name: 'receivedDate', label: 'Ngày nhận', type: 'date', required: true },
    { name: 'evidenceName', label: 'Tên chứng từ/biên bản', required: true },
  ];
  const canPost = Boolean(user && hasPermission(user, 'INBOUND_RECEIPT_POST'));
  return (
    <>
      <PageTitle
        title="Phiếu nhập kho"
        subtitle="Tạo phiếu nhận vật phẩm và chỉ cộng tồn kho sau khi ghi sổ."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tạo phiếu nhập
          </Button>
        }
      />
      <SurfaceCard>
        <Table
          rowKey="id"
          loading={receipts.isLoading}
          dataSource={receipts.data ?? []}
          columns={[
            { title: 'Mã phiếu', dataIndex: 'code' },
            { title: 'Vật phẩm', dataIndex: 'itemId' },
            { title: 'Số lượng', dataIndex: 'quantity', align: 'right' },
            { title: 'Ngày nhận', dataIndex: 'receivedDate', render: formatDate },
            { title: 'Chứng từ', dataIndex: 'evidenceName', responsive: ['lg'] },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (value: string) => <StatusTag status={value} />,
            },
            {
              title: 'Thao tác',
              render: (_, item) =>
                item.status === 'DRAFT' && canPost ? (
                  <Button
                    type="link"
                    icon={<CheckOutlined />}
                    loading={postMutation.isPending}
                    onClick={() =>
                      Modal.confirm({
                        title: 'Ghi sổ phiếu nhập?',
                        content: 'Tồn kho sẽ được cộng sau khi xác nhận.',
                        okText: 'Ghi sổ',
                        cancelText: 'Hủy',
                        onOk: () => postMutation.mutateAsync(item.id),
                      })
                    }
                  >
                    Ghi sổ
                  </Button>
                ) : item.status === 'POSTED' ? (
                  'Đã hoàn tất'
                ) : (
                  'Chỉ xem'
                ),
            },
          ]}
        />
      </SurfaceCard>
      <SmartFormModal
        open={open}
        title="Tạo phiếu nhập kho"
        fields={fields}
        loading={createMutation.isPending}
        successMessage="Tạo phiếu nhập kho thành công."
        onCancel={() => setOpen(false)}
        onSubmit={(values) => createMutation.mutateAsync(values).then(() => undefined)}
      />
    </>
  );
}

export function InventoryPage() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [selected, setSelected] = useState<SupportItem | null>(null);
  const query = useQuery({
    queryKey: ['inventory'],
    queryFn: () => managementApi.list<SupportItem>('/inventory'),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.postAction(`/inventory/${selected?.id}/adjustments`, values),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['inventory'] }),
        client.invalidateQueries({ queryKey: ['items'] }),
      ]);
    },
  });
  const canAdjust = Boolean(user && hasPermission(user, 'INVENTORY_ADJUST'));
  return (
    <>
      <PageTitle
        title="Số dư tồn kho"
        subtitle="Theo dõi tồn thực tế, số lượng đã giữ chỗ và các điều chỉnh có lý do."
      />
      <SurfaceCard>
        <Table
          rowKey="id"
          loading={query.isLoading}
          dataSource={query.data ?? []}
          columns={[
            { title: 'Mã', dataIndex: 'code' },
            { title: 'Vật phẩm', dataIndex: 'name' },
            { title: 'Tồn thực tế', dataIndex: 'onHand', align: 'right' },
            { title: 'Giữ chỗ', dataIndex: 'reserved', align: 'right' },
            { title: 'Khả dụng', dataIndex: 'available', align: 'right' },
            { title: 'Cập nhật', dataIndex: 'updatedAt', render: formatDate },
            {
              title: 'Thao tác',
              render: (_, item) =>
                canAdjust ? (
                  <Button type="link" icon={<ToolOutlined />} onClick={() => setSelected(item)}>
                    Điều chỉnh
                  </Button>
                ) : (
                  'Chỉ xem'
                ),
            },
          ]}
        />
      </SurfaceCard>
      <SmartFormModal
        open={Boolean(selected)}
        title={`Điều chỉnh tồn kho · ${selected?.name ?? ''}`}
        fields={[
          {
            name: 'quantityDelta',
            label: 'Số lượng thay đổi (+/-)',
            type: 'number',
            min: -100000,
            required: true,
          },
          { name: 'reason', label: 'Lý do điều chỉnh', type: 'textarea', required: true },
        ]}
        loading={mutation.isPending}
        successMessage="Điều chỉnh tồn kho thành công."
        onCancel={() => setSelected(null)}
        onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
      />
    </>
  );
}

export function AllocationPlansPage() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const plans = useQuery({
    queryKey: ['allocation-plans'],
    queryFn: () => managementApi.list<ItemAllocationPlan>('/allocation-plans'),
  });
  const items = useQuery({
    queryKey: ['items'],
    queryFn: () => managementApi.list<SupportItem>('/items'),
  });
  const beneficiaries = useQuery({
    queryKey: ['beneficiaries'],
    queryFn: () =>
      managementApi.list<{ id: string; code: string; fullName: string }>('/beneficiaries'),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.create('/allocation-plans', values),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['allocation-plans'] }),
        client.invalidateQueries({ queryKey: ['inventory'] }),
      ]);
    },
  });
  const fields: SmartField[] = [
    {
      name: 'itemId',
      label: 'Vật phẩm',
      type: 'select',
      required: true,
      options: (items.data ?? []).map((item) => ({
        value: item.id,
        label: `${item.name} · còn ${item.available} ${item.unit}`,
      })),
    },
    {
      name: 'beneficiaryId',
      label: 'Đối tượng nhận',
      type: 'select',
      required: true,
      options: (beneficiaries.data ?? []).map((item) => ({
        value: item.id,
        label: `${item.code} · ${item.fullName}`,
      })),
    },
    { name: 'plannedQuantity', label: 'Số lượng dự kiến', type: 'number', min: 1, required: true },
    { name: 'plannedDate', label: 'Ngày dự kiến', type: 'date', required: true },
  ];
  return (
    <>
      <PageTitle
        title="Kế hoạch phân bổ vật phẩm"
        subtitle="Giữ chỗ tồn kho theo đối tượng trước khi thực hiện cấp phát."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Tạo kế hoạch
          </Button>
        }
      />
      <SurfaceCard>
        <Table
          rowKey="id"
          loading={plans.isLoading}
          dataSource={plans.data ?? []}
          columns={[
            { title: 'Mã', dataIndex: 'code' },
            { title: 'Vật phẩm', dataIndex: 'itemId' },
            { title: 'Đối tượng', dataIndex: 'beneficiaryId' },
            { title: 'Số lượng', dataIndex: 'plannedQuantity', align: 'right' },
            { title: 'Ngày dự kiến', dataIndex: 'plannedDate', render: formatDate },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (value: string) => <StatusTag status={value} />,
            },
          ]}
        />
      </SurfaceCard>
      <SmartFormModal
        open={open}
        title="Tạo kế hoạch phân bổ"
        fields={fields}
        loading={mutation.isPending}
        successMessage="Tạo kế hoạch phân bổ thành công."
        onCancel={() => setOpen(false)}
        onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
      />
    </>
  );
}

function DistributionTable({ history = false }: { history?: boolean }) {
  const { user } = useAuth();
  const { message } = App.useApp();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['distributions'],
    queryFn: () => managementApi.list<ItemDistribution>('/distributions'),
  });
  const confirm = useMutation({
    mutationFn: (id: string) => managementApi.postAction(`/distributions/${id}/confirm`, {}),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['distributions'] });
      message.success('Đã xác nhận bàn giao vật phẩm.');
    },
  });
  const canConfirm = Boolean(user && hasPermission(user, 'DISTRIBUTION_CONFIRM'));
  return (
    <Table
      rowKey="id"
      loading={query.isLoading}
      dataSource={(query.data ?? []).filter((item) => !history || item.status === 'CONFIRMED')}
      columns={[
        { title: 'Mã cấp phát', dataIndex: 'code' },
        { title: 'Đối tượng', dataIndex: 'beneficiaryId' },
        { title: 'Vật phẩm', dataIndex: 'itemId' },
        { title: 'Số lượng', dataIndex: 'quantity', align: 'right' },
        { title: 'Ngày cấp', dataIndex: 'distributionDate', render: formatDate },
        {
          title: 'Trạng thái',
          dataIndex: 'status',
          render: (value: string) => <StatusTag status={value} />,
        },
        ...(!history
          ? [
              {
                title: 'Thao tác',
                render: (_: unknown, item: ItemDistribution) =>
                  item.status === 'DISTRIBUTED' && canConfirm ? (
                    <Button type="link" onClick={() => confirm.mutate(item.id)}>
                      Xác nhận bàn giao
                    </Button>
                  ) : item.status === 'CONFIRMED' ? (
                    'Đã xác nhận'
                  ) : (
                    'Chỉ xem'
                  ),
              },
            ]
          : []),
      ]}
    />
  );
}

export function DistributionsPage() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const plans = useQuery({
    queryKey: ['allocation-plans'],
    queryFn: () => managementApi.list<ItemAllocationPlan>('/allocation-plans'),
  });
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => managementApi.create('/distributions', values),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['distributions'] }),
        client.invalidateQueries({ queryKey: ['allocation-plans'] }),
        client.invalidateQueries({ queryKey: ['inventory'] }),
      ]);
    },
  });
  return (
    <>
      <PageTitle
        title="Cấp phát vật phẩm"
        subtitle="Lập biên bản cấp phát từ kế hoạch đã giữ chỗ và xác nhận bàn giao."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Ghi nhận cấp phát
          </Button>
        }
      />
      <SurfaceCard>
        <DistributionTable />
      </SurfaceCard>
      <SmartFormModal
        open={open}
        title="Ghi nhận cấp phát"
        fields={[
          {
            name: 'allocationPlanId',
            label: 'Kế hoạch phân bổ',
            type: 'select',
            required: true,
            options: (plans.data ?? [])
              .filter((item) => item.status !== 'COMPLETED')
              .map((item) => ({
                value: item.id,
                label: `${item.code} · tối đa ${item.plannedQuantity}`,
              })),
          },
          { name: 'quantity', label: 'Số lượng cấp phát', type: 'number', min: 1, required: true },
          { name: 'distributionDate', label: 'Ngày cấp phát', type: 'date', required: true },
        ]}
        loading={mutation.isPending}
        successMessage="Ghi nhận cấp phát thành công."
        onCancel={() => setOpen(false)}
        onSubmit={(values) => mutation.mutateAsync(values).then(() => undefined)}
      />
    </>
  );
}

export function DistributionHistoryPage() {
  return (
    <>
      <PageTitle
        title="Lịch sử cấp phát"
        subtitle="Tra cứu các biên bản đã được người nhận hoặc cán bộ xác nhận."
      />
      <SurfaceCard>
        <DistributionTable history />
      </SurfaceCard>
    </>
  );
}
