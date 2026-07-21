import type { SystemRole } from '../shared/types/domain';

export interface MockAuthPrincipal {
  authenticated: true;
  userId: string;
  role: SystemRole;
}

let principal: MockAuthPrincipal | null = null;

export function setMockAuthPrincipal(userId: string, role: SystemRole): void {
  principal = { authenticated: true, userId, role };
}

export function clearMockAuthPrincipal(): void {
  principal = null;
}

export function getMockAuthPrincipal(): MockAuthPrincipal | null {
  return principal ? { ...principal } : null;
}
