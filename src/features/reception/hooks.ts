import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { receptionApi } from './api';
import type { ApplicationQuery, IntakeInput, OcrResult, TransitionInput } from './model';

export const receptionKeys = {
  root: ['reception'] as const,
  dashboard: () => [...receptionKeys.root, 'dashboard'] as const,
  applications: (query: ApplicationQuery) =>
    [...receptionKeys.root, 'applications', query] as const,
  application: (id: string) => [...receptionKeys.root, 'application', id] as const,
};

export function useReceptionDashboard() {
  return useQuery({ queryKey: receptionKeys.dashboard(), queryFn: receptionApi.dashboard });
}

export function useReceptionApplications(query: ApplicationQuery) {
  return useQuery({
    queryKey: receptionKeys.applications(query),
    queryFn: () => receptionApi.applications(query),
  });
}

export function useReceptionApplication(id: string) {
  return useQuery({
    queryKey: receptionKeys.application(id),
    queryFn: () => receptionApi.application(id),
    enabled: Boolean(id),
  });
}

function useRefreshApplication(id?: string) {
  const client = useQueryClient();
  return async () => {
    await client.invalidateQueries({ queryKey: receptionKeys.root });
    if (id) await client.invalidateQueries({ queryKey: receptionKeys.application(id) });
  };
}

export function useCreateIntake() {
  const refresh = useRefreshApplication();
  return useMutation({
    mutationFn: (input: IntakeInput) => receptionApi.createIntake(input),
    onSuccess: refresh,
  });
}

export function useReceptionTransition(id: string) {
  const refresh = useRefreshApplication(id);
  return useMutation({
    mutationFn: (input: TransitionInput) => receptionApi.transition(id, input),
    onSuccess: refresh,
  });
}

export function useDocumentUpload(id: string) {
  const refresh = useRefreshApplication(id);
  return useMutation({
    mutationFn: ({ file, description }: { file: File; description: string }) =>
      receptionApi.uploadDocument(id, file, description),
    onSuccess: refresh,
  });
}

export function useOcr(id: string) {
  return useMutation({ mutationFn: (file: File) => receptionApi.runOcr(id, file) });
}

export function useConfirmOcr(id: string) {
  const refresh = useRefreshApplication(id);
  return useMutation({
    mutationFn: (result: OcrResult) => receptionApi.confirmOcr(id, result),
    onSuccess: refresh,
  });
}
