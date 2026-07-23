import type {
  BackupRecord,
  Permission,
  SystemConfiguration,
  SystemRole,
} from '../../shared/types/domain';
import {
  mapAdminPage,
  normalizeBackendError,
  unwrapApiResponse,
  type AdminPage,
  type ApiResponse,
  type BackendPageResult,
} from '../../services/api/backendContracts';
import { backendClient } from '../../services/api/backendClient';
import { apiClient } from '../../services/api/client';
import type {
  AdminAuditLog,
  AdminAuditLogDetail,
  AdminDashboard,
  AdminUserDetail,
  AdminUserListItem,
} from './types';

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

async function fromBackend<T>(request: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  try {
    const response = await request;
    return unwrapApiResponse(response.data);
  } catch (error) {
    throw normalizeBackendError(error);
  }
}

function adaptAuditLog(dto: AdminAuditLog): AdminAuditLog {
  return {
    id: dto.id,
    userId: dto.userId ?? null,
    actorName: dto.actorName ?? null,
    action: dto.action,
    entityType: dto.entityType,
    entityId: dto.entityId ?? null,
    oldValue: dto.oldValue ?? null,
    newValue: dto.newValue ?? null,
    ipAddress: dto.ipAddress ?? null,
    severity: dto.severity,
    createdAt: dto.createdAt,
  };
}

export function adaptAdminUserListItem(dto: AdminUserListItem): AdminUserListItem {
  return {
    id: dto.id,
    username: dto.username,
    name: dto.name,
    roleId: dto.roleId ?? null,
    roleName: dto.roleName ?? null,
    email: dto.email ?? null,
    status: dto.status,
    tempLocked: Boolean(dto.tempLocked),
  };
}

export function adaptAdminUserDetail(dto: AdminUserDetail): AdminUserDetail {
  return {
    ...adaptAdminUserListItem(dto),
    phone: dto.phone ?? null,
    position: dto.position ?? null,
    assignedArea: dto.assignedArea ?? null,
    lockedUntil: dto.lockedUntil ?? null,
    failedLoginAttempts: dto.failedLoginAttempts ?? null,
    lastLoginAt: dto.lastLoginAt ?? null,
    dob: dto.dob ?? null,
    gender: dto.gender ?? null,
    nationalIdVerified: dto.nationalIdVerified ?? null,
    createdAt: dto.createdAt ?? null,
    updatedAt: dto.updatedAt ?? null,
  };
}

export const administrationApi = {
  async dashboard(): Promise<AdminDashboard> {
    return fromBackend(
      backendClient.get<ApiResponse<AdminDashboard>>('/admin/dashboard', {
        params: { recentSize: 5 },
      }),
    );
  },

  async users(params: {
    q?: string;
    page?: number;
    pageSize?: number;
  }): Promise<BackendPageResult<AdminUserListItem>> {
    const page = await fromBackend(
      backendClient.get<ApiResponse<AdminPage<AdminUserListItem>>>('/admin/users', {
        params: {
          q: params.q,
          page: Math.max(0, (params.page ?? 1) - 1),
          size: params.pageSize ?? 20,
        },
      }),
    );
    const mapped = mapAdminPage(page);
    return { ...mapped, items: mapped.items.map(adaptAdminUserListItem) };
  },

  async user(userId: string): Promise<AdminUserDetail> {
    const user = await fromBackend(
      backendClient.get<ApiResponse<AdminUserDetail>>(
        `/admin/users/${encodeURIComponent(userId)}`,
      ),
    );
    return adaptAdminUserDetail(user);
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
  }): Promise<BackendPageResult<AdminAuditLog>> {
    const page = await fromBackend(
      backendClient.get<ApiResponse<AdminPage<AdminAuditLog>>>('/admin/logs', {
        params: {
          q: params.q,
          page: Math.max(0, (params.page ?? 1) - 1),
          size: params.pageSize ?? 20,
        },
      }),
    );
    const mapped = mapAdminPage(page);
    return { ...mapped, items: mapped.items.map(adaptAuditLog) };
  },

  async auditLog(auditId: number): Promise<AdminAuditLogDetail> {
    const log = await fromBackend(
      backendClient.get<ApiResponse<AdminAuditLogDetail>>(`/admin/logs/${auditId}`),
    );
    return { ...adaptAuditLog(log), actorRole: log.actorRole ?? null };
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
