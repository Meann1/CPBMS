import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { citizenApi } from './api';
import type {
  ApplicationFilters,
  ApplicationTransitionPayload,
  CreateBackendSupportRequestPayload,
  CreateApplicationPayload,
  PolicyFilters,
  SupportRequestPayload,
  UpdateApplicationPayload,
} from './types';

export const citizenQueryKeys = {
  all: ['citizen'] as const,
  dashboard: () => [...citizenQueryKeys.all, 'dashboard'] as const,
  policies: (filters: PolicyFilters) => [...citizenQueryKeys.all, 'policies', filters] as const,
  policy: (id: string) => [...citizenQueryKeys.all, 'policy', id] as const,
  applicationsRoot: () => [...citizenQueryKeys.all, 'applications'] as const,
  applications: (filters: ApplicationFilters) =>
    [...citizenQueryKeys.applicationsRoot(), filters] as const,
  application: (id: string) => [...citizenQueryKeys.applicationsRoot(), 'detail', id] as const,
  notificationsRoot: () => [...citizenQueryKeys.all, 'notifications'] as const,
  notifications: (filters: { read?: boolean; page?: number; pageSize?: number }) =>
    [...citizenQueryKeys.notificationsRoot(), filters] as const,
  supportRequestsRoot: () => [...citizenQueryKeys.all, 'support-requests', 'real'] as const,
  supportRequests: (filters: { page?: number; pageSize?: number }) =>
    [...citizenQueryKeys.supportRequestsRoot(), filters] as const,
};

export function useCitizenDashboard() {
  return useQuery({
    queryKey: citizenQueryKeys.dashboard(),
    queryFn: citizenApi.getDashboard,
  });
}

export function usePolicies(filters: PolicyFilters = {}) {
  return useQuery({
    queryKey: citizenQueryKeys.policies(filters),
    queryFn: () => citizenApi.getPolicies(filters),
  });
}

export function usePolicy(id?: string) {
  return useQuery({
    queryKey: citizenQueryKeys.policy(id ?? ''),
    queryFn: () => citizenApi.getPolicy(id ?? ''),
    enabled: Boolean(id),
  });
}

export function useApplications(filters: ApplicationFilters = {}) {
  return useQuery({
    queryKey: citizenQueryKeys.applications(filters),
    queryFn: () => citizenApi.getApplications(filters),
  });
}

export function useApplication(id?: string) {
  return useQuery({
    queryKey: citizenQueryKeys.application(id ?? ''),
    queryFn: () => citizenApi.getApplication(id ?? ''),
    enabled: Boolean(id),
  });
}

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateApplicationPayload) => citizenApi.createApplication(payload),
    onSuccess: (application) => {
      queryClient.setQueryData(citizenQueryKeys.application(application.id), application);
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.applicationsRoot() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.dashboard() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.notificationsRoot() });
    },
  });
}

export function useUpdateApplication(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateApplicationPayload) => citizenApi.updateApplication(id, payload),
    onSuccess: (application) => {
      queryClient.setQueryData(citizenQueryKeys.application(id), application);
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.applicationsRoot() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.dashboard() });
    },
  });
}

export function useTransitionApplication(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ApplicationTransitionPayload) =>
      citizenApi.transitionApplication(id, payload),
    onSuccess: (application) => {
      queryClient.setQueryData(citizenQueryKeys.application(id), application);
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.applicationsRoot() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.dashboard() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.notificationsRoot() });
    },
  });
}

export function useNotifications(filters: { read?: boolean; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: citizenQueryKeys.notifications(filters),
    queryFn: () => citizenApi.getNotifications(filters),
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: citizenApi.markNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.dashboard() });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: citizenApi.markAllNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.dashboard() });
    },
  });
}

export function useChat() {
  return useMutation({ mutationFn: citizenApi.sendChatMessage });
}

export function useSubmitSupport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBackendSupportRequestPayload) =>
      citizenApi.submitSupportRequest(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: citizenQueryKeys.supportRequestsRoot() });
    },
  });
}

export function useMySupportRequests(filters: { page?: number; pageSize?: number } = {}) {
  return useQuery({
    queryKey: citizenQueryKeys.supportRequests(filters),
    queryFn: () => citizenApi.getMySupportRequests(filters),
  });
}

export function useSubmitFeedback() {
  return useMutation({
    mutationFn: (payload: SupportRequestPayload) => citizenApi.submitFeedbackRequest(payload),
  });
}
