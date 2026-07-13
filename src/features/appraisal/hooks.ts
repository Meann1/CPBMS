import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appraisalApi, type AppraisalQuery, type AppraisalTransition } from './api';

const keys = {
  root: ['appraisal'] as const,
  dashboard: ['appraisal', 'dashboard'] as const,
  list: (query: AppraisalQuery) => ['appraisal', 'applications', query] as const,
  detail: (id: string) => ['appraisal', 'application', id] as const,
};

export function useAppraisalDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: appraisalApi.dashboard });
}

export function useAppraisalApplications(query: AppraisalQuery) {
  return useQuery({ queryKey: keys.list(query), queryFn: () => appraisalApi.applications(query) });
}

export function useAppraisalApplication(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: () => appraisalApi.application(id),
    enabled: Boolean(id),
  });
}

export function useAppraisalTransition(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: AppraisalTransition) => appraisalApi.transition(id, input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
      await client.invalidateQueries({ queryKey: keys.detail(id) });
    },
  });
}
