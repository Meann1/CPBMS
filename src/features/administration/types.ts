export interface AdminDashboard {
  accounts: {
    total: number;
    active: number;
    pendingVerification: number;
    locked: number;
    banned: number;
    tempLocked: number;
  };
  recentActivities: Array<{
    id: number;
    action: string;
    entityType: string;
    entityId: string | null;
    actorId: string | null;
    actorName: string | null;
    detail: string | null;
    createdAt: string;
  }>;
  operational: {
    status: string;
    serverTime: string;
    startedAt: string;
    version: string;
    environment: string;
    simulatedServices: string[];
  };
}

export type AuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL' | string;

export interface AdminAuditLog {
  id: number;
  userId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  severity: AuditSeverity;
  createdAt: string;
}

export interface AdminAuditLogDetail extends AdminAuditLog {
  actorRole: string | null;
}

export interface AdminUserListItem {
  id: string;
  username: string;
  name: string;
  roleId: number | null;
  roleName: string | null;
  email: string | null;
  status: string;
  tempLocked: boolean;
}

export interface AdminUserDetail extends AdminUserListItem {
  phone: string | null;
  position: string | null;
  assignedArea: string | null;
  lockedUntil: string | null;
  failedLoginAttempts: number | null;
  lastLoginAt: string | null;
  dob: string | null;
  gender: boolean | null;
  nationalIdVerified: boolean | null;
  createdAt: string | null;
  updatedAt: string | null;
}
