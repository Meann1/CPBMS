import type {
  AuditLog,
  BackupRecord,
  DashboardSummary,
  PaginatedResponse,
  Permission,
  SystemConfiguration,
  SystemRole,
  User,
} from '../../shared/types/domain';
import { apiClient } from '../../services/api/client';

export interface RoleSummary {
  role: SystemRole;
  permissions: Permission[];
  userCount: number;
}

export interface WorkflowConfiguration {
  intakeSlaDays: number;
  appraisalSlaDays: number;
  headReviewSlaDays: number;
  finalApprovalSlaDays: number;
  requireDigitalSignature: boolean;
  autoPublishAfterIssue: boolean;
}

export interface ExtendedSystemConfiguration extends SystemConfiguration {
  workflow?: WorkflowConfiguration;
}

type DataResponse<T> = { data: T; message?: string };

export const administrationApi = {
  async dashboard(): Promise<DashboardSummary> {
    const { data } = await apiClient.get<DataResponse<DashboardSummary>>(
      '/dashboard/administration',
    );
    return data.data;
  },

  async users(params: {
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<User>> {
    const { data } = await apiClient.get<PaginatedResponse<User>>('/users', { params });
    return data;
  },

  async user(userId: string): Promise<User> {
    const { data } = await apiClient.get<DataResponse<User>>(`/users/${userId}`);
    return data.data;
  },

  async createUser(
    payload: Pick<
      User,
      'username' | 'fullName' | 'email' | 'phone' | 'role' | 'title' | 'administrativeArea'
    >,
  ): Promise<User> {
    const { data } = await apiClient.post<DataResponse<User>>('/users', payload);
    return data.data;
  },

  async updateUser(
    userId: string,
    payload: Partial<Pick<User, 'fullName' | 'role' | 'permissions'>>,
  ): Promise<User> {
    const { data } = await apiClient.patch<DataResponse<User>>(`/users/${userId}`, payload);
    return data.data;
  },

  async deactivateUser(userId: string): Promise<User> {
    const { data } = await apiClient.patch<DataResponse<User>>(`/users/${userId}`, {
      action: 'DEACTIVATE',
    });
    return data.data;
  },

  async roles(): Promise<RoleSummary[]> {
    const { data } = await apiClient.get<DataResponse<RoleSummary[]>>('/roles');
    return data.data;
  },

  async updateRolePermissions(role: SystemRole, permissions: Permission[]): Promise<void> {
    await apiClient.patch(`/roles/${role}/permissions`, { permissions });
  },

  async configuration(): Promise<ExtendedSystemConfiguration> {
    const { data } =
      await apiClient.get<DataResponse<ExtendedSystemConfiguration>>('/configuration');
    return data.data;
  },

  async updateConfiguration(
    payload: Partial<ExtendedSystemConfiguration>,
  ): Promise<ExtendedSystemConfiguration> {
    const { data } = await apiClient.patch<DataResponse<ExtendedSystemConfiguration>>(
      '/configuration',
      payload,
    );
    return data.data;
  },

  async testIntegration(
    service: 'email' | 'sms' | 'ocr',
  ): Promise<{ service: string; health: string }> {
    const { data } = await apiClient.post<DataResponse<{ service: string; health: string }>>(
      `/configuration/integrations/${service}/test`,
    );
    return data.data;
  },

  async auditLogs(params: {
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<AuditLog>> {
    const { data } = await apiClient.get<PaginatedResponse<AuditLog>>('/audit-logs', { params });
    return data;
  },

  async auditLog(auditId: string): Promise<AuditLog> {
    const { data } = await apiClient.get<DataResponse<AuditLog>>(`/audit-logs/${auditId}`);
    return data.data;
  },

  async backups(): Promise<BackupRecord[]> {
    const { data } = await apiClient.get<DataResponse<BackupRecord[]>>('/backups');
    return data.data;
  },

  async createBackup(type: BackupRecord['type']): Promise<BackupRecord> {
    const { data } = await apiClient.post<DataResponse<BackupRecord>>('/backups', { type });
    return data.data;
  },

  async restore(backupId: string): Promise<void> {
    await apiClient.post('/restore', { backupId, confirmed: true });
  },
};
