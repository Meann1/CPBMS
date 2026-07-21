import { describe, expect, it } from 'vitest';

import { SYSTEM_ROLES, type SystemRole } from '../../shared/types/domain';
import {
  mapBackendRole,
  requireMappedRole,
  roleLandingRoutes,
  UnsupportedBackendRoleError,
} from './roles';

const backendRoles: Array<{ backendRole: string; role: SystemRole }> = [
  { backendRole: 'Citizen', role: 'CITIZEN' },
  { backendRole: 'Reception', role: 'RECEPTION_OFFICER' },
  { backendRole: 'Appraisal', role: 'APPRAISAL_OFFICER' },
  { backendRole: 'Head', role: 'HEAD_OF_DIVISION' },
  { backendRole: 'Leader', role: 'COMMUNE_LEADER' },
  { backendRole: 'Records', role: 'RECORDS_CLERK' },
  { backendRole: 'Management', role: 'MANAGEMENT_OFFICER' },
  { backendRole: 'Admin', role: 'SYSTEM_ADMINISTRATOR' },
];

describe('Backend role mapping', () => {
  it.each(backendRoles)('maps $backendRole to $role', ({ backendRole, role }) => {
    expect(mapBackendRole(backendRole)).toBe(role);
  });

  it.each(SYSTEM_ROLES)('maps stable role code %s to itself', (role) => {
    expect(mapBackendRole(role)).toBe(role);
  });

  it('defines one distinct landing route for every supported Front-end role', () => {
    expect(Object.keys(roleLandingRoutes).sort()).toEqual([...SYSTEM_ROLES].sort());
    expect(new Set(Object.values(roleLandingRoutes)).size).toBe(SYSTEM_ROLES.length);
    expect(roleLandingRoutes.RECORDS_CLERK).toBe('/records/dashboard');
  });

  it('handles an unknown Backend role without unsafe route lookup', () => {
    expect(mapBackendRole('UNSUPPORTED_ROLE')).toBeNull();
    expect(mapBackendRole('   ')).toBeNull();
    expect(mapBackendRole('constructor')).toBeNull();
    expect(mapBackendRole('toString')).toBeNull();
    expect(mapBackendRole(null)).toBeNull();
    expect(mapBackendRole(undefined)).toBeNull();

    try {
      requireMappedRole('UNSUPPORTED_ROLE');
      throw new Error('Expected requireMappedRole to reject an unsupported role.');
    } catch (error) {
      expect(error).toBeInstanceOf(UnsupportedBackendRoleError);
      expect((error as UnsupportedBackendRoleError).backendRole).toBe('UNSUPPORTED_ROLE');
    }
  });
});
