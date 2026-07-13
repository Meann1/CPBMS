import { PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Input, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { PageEmpty, PageError, PageLoading } from '../../../shared/components/AsyncStates';
import { PageTitle, SurfaceCard } from '../../../shared/components/PageElements';
import { useAuth } from '../../auth/AuthContext';
import { hasPermission } from '../../../shared/permissions/authorization';
import type { Permission } from '../../../shared/types/domain';
import { managementApi, type ResourceRecord } from '../api';
import { SmartFormModal, type SmartField } from './SmartFormModal';

export function ResourcePage<T extends ResourceRecord>({
  title,
  subtitle,
  endpoint,
  queryKey,
  columns,
  searchableFields,
  createLabel,
  createTitle,
  createFields,
  createSuccessMessage,
  transformCreate,
  createPermission,
}: {
  title: string;
  subtitle: string;
  endpoint: string;
  queryKey: string;
  columns: ColumnsType<T>;
  searchableFields: Array<keyof T>;
  createLabel?: string;
  createTitle?: string;
  createFields?: SmartField[];
  createSuccessMessage?: string;
  transformCreate?: (values: Record<string, unknown>) => Record<string, unknown>;
  createPermission?: Permission;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const canCreate = Boolean(
    createFields && (!createPermission || (user && hasPermission(user, createPermission))),
  );
  const query = useQuery({
    queryKey: [queryKey],
    queryFn: () => managementApi.list<T>(endpoint),
  });
  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      managementApi.create<T>(endpoint, transformCreate ? transformCreate(values) : values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [queryKey] });
    },
  });
  const filtered = useMemo(() => {
    const normalized = keyword.trim().toLocaleLowerCase('vi');
    return (query.data ?? []).filter((item) =>
      searchableFields.some((field) =>
        String(item[field] ?? '')
          .toLocaleLowerCase('vi')
          .includes(normalized),
      ),
    );
  }, [keyword, query.data, searchableFields]);

  return (
    <>
      <PageTitle
        title={title}
        subtitle={subtitle}
        extra={
          canCreate ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
              {createLabel ?? 'Tạo mới'}
            </Button>
          ) : undefined
        }
      />
      <SurfaceCard>
        <div className="table-toolbar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Tìm kiếm trong danh sách"
            style={{ width: 340, maxWidth: '100%' }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>
            Làm mới
          </Button>
        </div>
        {query.isLoading ? (
          <PageLoading />
        ) : query.isError ? (
          <PageError onRetry={() => void query.refetch()} />
        ) : filtered.length === 0 ? (
          <PageEmpty />
        ) : (
          <Table<T>
            rowKey="id"
            className="responsive-table"
            columns={columns}
            dataSource={filtered}
            pagination={{
              pageSize: 8,
              showSizeChanger: true,
              showTotal: (total) => `${total} bản ghi`,
            }}
          />
        )}
      </SurfaceCard>
      {createFields && canCreate && (
        <SmartFormModal
          open={modalOpen}
          title={createTitle ?? createLabel ?? 'Tạo mới'}
          fields={createFields}
          loading={createMutation.isPending}
          successMessage={createSuccessMessage ?? 'Lưu thông tin thành công.'}
          onCancel={() => setModalOpen(false)}
          onSubmit={async (values) => {
            await createMutation.mutateAsync(values);
          }}
        />
      )}
    </>
  );
}
