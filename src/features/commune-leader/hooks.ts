import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leaderApi, type LeaderAction } from './api';

const keys = {
  root: ['commune-leader'] as const,
  dashboard: ['commune-leader', 'dashboard'] as const,
  list: (params: Record<string, unknown>) => ['commune-leader', 'applications', params] as const,
  detail: (id: string) => ['commune-leader', 'application', id] as const,
};
export const useLeaderDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: leaderApi.dashboard });
export const useLeaderApplications = (params: Record<string, unknown>) =>
  useQuery({ queryKey: keys.list(params), queryFn: () => leaderApi.applications(params) });
export const useLeaderApplication = (id: string) =>
  useQuery({
    queryKey: keys.detail(id),
    queryFn: () => leaderApi.application(id),
    enabled: Boolean(id),
  });
export function useLeaderTransition(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      payload,
    }: {
      action: LeaderAction;
      payload?: Record<string, unknown>;
    }) => leaderApi.transition(id, action, payload),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}
