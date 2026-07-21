import type { SystemRole } from '../../shared/types/domain';

const backendRoleMap: Readonly<Record<string, SystemRole>> = {
  Citizen: 'CITIZEN',
  Reception: 'RECEPTION_OFFICER',
  Appraisal: 'APPRAISAL_OFFICER',
  Head: 'HEAD_OF_DIVISION',
  Leader: 'COMMUNE_LEADER',
  Records: 'RECORDS_CLERK',
  Management: 'MANAGEMENT_OFFICER',
  Admin: 'SYSTEM_ADMINISTRATOR',
  CITIZEN: 'CITIZEN',
  RECEPTION_OFFICER: 'RECEPTION_OFFICER',
  APPRAISAL_OFFICER: 'APPRAISAL_OFFICER',
  HEAD_OF_DIVISION: 'HEAD_OF_DIVISION',
  COMMUNE_LEADER: 'COMMUNE_LEADER',
  RECORDS_CLERK: 'RECORDS_CLERK',
  MANAGEMENT_OFFICER: 'MANAGEMENT_OFFICER',
  SYSTEM_ADMINISTRATOR: 'SYSTEM_ADMINISTRATOR',
};

export const roleLandingRoutes: Readonly<Record<SystemRole, string>> = {
  CITIZEN: '/citizen/dashboard',
  RECEPTION_OFFICER: '/reception/dashboard',
  APPRAISAL_OFFICER: '/appraisal/dashboard',
  HEAD_OF_DIVISION: '/division-head/dashboard',
  COMMUNE_LEADER: '/commune-leader/dashboard',
  RECORDS_CLERK: '/records/dashboard',
  MANAGEMENT_OFFICER: '/management/dashboard',
  SYSTEM_ADMINISTRATOR: '/administration/dashboard',
};

export const roleLabels: Readonly<Record<SystemRole, string>> = {
  CITIZEN: 'Công dân',
  RECEPTION_OFFICER: 'Cán bộ tiếp nhận',
  APPRAISAL_OFFICER: 'Cán bộ thẩm định',
  HEAD_OF_DIVISION: 'Trưởng phòng',
  COMMUNE_LEADER: 'Lãnh đạo xã',
  RECORDS_CLERK: 'Văn thư – lưu trữ',
  MANAGEMENT_OFFICER: 'Cán bộ quản lý',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
};

export class UnsupportedBackendRoleError extends Error {
  constructor(readonly backendRole: string) {
    super('Vai trò tài khoản chưa được hỗ trợ trên hệ thống Front-end.');
    this.name = 'UnsupportedBackendRoleError';
  }
}

export function mapBackendRole(role: unknown): SystemRole | null {
  if (typeof role !== 'string') return null;
  const normalizedRole = role.trim();
  return Object.prototype.hasOwnProperty.call(backendRoleMap, normalizedRole)
    ? backendRoleMap[normalizedRole]
    : null;
}

export function requireMappedRole(role: string): SystemRole {
  const mapped = mapBackendRole(role);
  if (!mapped) throw new UnsupportedBackendRoleError(role);
  return mapped;
}
