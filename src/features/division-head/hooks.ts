import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { divisionHeadApi, type BenefitRuleInput, type PolicyInput } from './api';

const keys = {
  root: ['division-head'] as const,
  dashboard: ['division-head', 'dashboard'] as const,
  apps: (params: Record<string, unknown>) => ['division-head', 'applications', params] as const,
  app: (id: string) => ['division-head', 'application', id] as const,
  policies: (params: Record<string, unknown>) => ['division-head', 'policies', params] as const,
  policy: (id: string) => ['division-head', 'policy', id] as const,
  rules: (policyId?: string) => ['division-head', 'rules', policyId] as const,
};

export const useHeadDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: divisionHeadApi.dashboard });
export const useHeadApplications = (params: Record<string, unknown>) =>
  useQuery({ queryKey: keys.apps(params), queryFn: () => divisionHeadApi.applications(params) });
export const useHeadApplication = (id: string) =>
  useQuery({
    queryKey: keys.app(id),
    queryFn: () => divisionHeadApi.application(id),
    enabled: Boolean(id),
  });

export function useHeadTransition(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      action,
      payload,
    }: {
      action: 'REJECT_AS_HEAD' | 'SUBMIT_TO_COMMUNE_LEADER';
      payload: Record<string, unknown>;
    }) => divisionHeadApi.transition(id, action, payload),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}

export const usePolicies = (params: Record<string, unknown>) =>
  useQuery({ queryKey: keys.policies(params), queryFn: () => divisionHeadApi.policies(params) });
export const usePolicy = (id: string) =>
  useQuery({
    queryKey: keys.policy(id),
    queryFn: () => divisionHeadApi.policy(id),
    enabled: Boolean(id),
  });

export function useSavePolicy(id?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PolicyInput) => divisionHeadApi.savePolicy(input, id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}

export function usePublishPolicy() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: divisionHeadApi.publishPolicy,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}

export const useBenefitRules = (policyId?: string) =>
  useQuery({
    queryKey: keys.rules(policyId),
    queryFn: () => divisionHeadApi.benefitRules(policyId),
  });

export function useSaveBenefitRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BenefitRuleInput) => divisionHeadApi.saveBenefitRule(input),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: keys.root });
    },
  });
}
