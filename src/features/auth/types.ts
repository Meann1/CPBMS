import type { SystemRole } from '../../shared/types/domain';

export interface ApiResponse<T> {
  code: number;
  message: string;
  data?: T | null;
}

export interface BackendAuthUserDto {
  userId: string;
  email: string;
  name?: string | null;
  role: string;
  accessTokenExpiresAt?: string | null;
}

export interface AuthUser {
  userId: string;
  email: string;
  name: string | null;
  backendRole: string;
  role: SystemRole;
}

export interface UserProfileDto {
  userId: string;
  name?: string | null;
  email: string;
  nationalId?: string | null;
  phone?: string | null;
  address?: string | null;
  provinceCode?: string | null;
  provinceName?: string | null;
  wardCode?: string | null;
  wardName?: string | null;
  specificAddress?: string | null;
  fullAddress?: string | null;
  avatarUrl?: string | null;
  status: string;
  role: string;
  dob?: string | null;
  nationalIdVerified: boolean;
  gender?: boolean | null;
}

export interface UpdateUserProfileDto {
  name?: string;
  nationalId?: string;
  dob?: string;
  email?: string;
  phone?: string;
  provinceCode?: string;
  provinceName?: string;
  wardCode?: string;
  wardName?: string;
  specificAddress?: string;
  gender?: boolean;
}

export interface AdministrativeUnitDto {
  code: string;
  name: string;
}

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';
