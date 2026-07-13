import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { recordsApi, type RecordsAction } from './api';

const keys = {
  root: ['records'] as const,
  dashboard: ['records', 'dashboard'] as const,
  list: (params: Record<string, unknown>) => ['records', 'applications', params] as const,
  detail: (id: string) => ['records', 'application', id] as const,
};
export const useRecordsDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: recordsApi.dashboard });
export const useRecordsApplications = (params: Record<string, unknown>) =>
  useQuery({ queryKey: keys.list(params), queryFn: () => recordsApi.applications(params) });
export const useRecordsApplication = (id: string) =>
  useQuery({
    queryKey: keys.detail(id),
    queryFn: () => recordsApi.application(id),
    enabled: Boolean(id),
  });
export function useRecordsTransition(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      payload,
    }: {
      action: RecordsAction;
      payload?: Record<string, unknown>;
    }) => recordsApi.transition(id, action, payload),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}
