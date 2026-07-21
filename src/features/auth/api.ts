import { backendClient, refreshBackendSession } from '../../services/api/backendClient';
import { requireMappedRole } from './roles';
import type {
  ApiResponse,
  AdministrativeUnitDto,
  AuthUser,
  BackendAuthUserDto,
  UpdateUserProfileDto,
  UserProfileDto,
} from './types';

function adaptAdministrativeUnits(value: unknown): AdministrativeUnitDto[] {
  if (!Array.isArray(value)) {
    throw new Error('Backend trả về danh mục hành chính không hợp lệ.');
  }

  return value.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Đơn vị hành chính tại vị trí ${index} không hợp lệ.`);
    }
    const code = 'code' in item && typeof item.code === 'string' ? item.code.trim() : '';
    const name = 'name' in item && typeof item.name === 'string' ? item.name.trim() : '';
    if (!code || !name) {
      throw new Error(`Đơn vị hành chính tại vị trí ${index} thiếu code hoặc name.`);
    }
    return { code, name };
  });
}

function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Backend Auth response thiếu trường bắt buộc: ${field}.`);
  }
  return value.trim();
}

export function adaptBackendAuthUser(dto: BackendAuthUserDto): AuthUser {
  const userId = requireText(dto.userId, 'userId');
  const email = requireText(dto.email, 'email');
  const backendRole = requireText(dto.role, 'role');
  return {
    userId,
    email,
    name: typeof dto.name === 'string' && dto.name.trim() ? dto.name.trim() : null,
    backendRole,
    role: requireMappedRole(backendRole),
  };
}

function unwrap<T>(response: ApiResponse<T>): T {
  if (!response || response.code !== 200 || response.data == null) {
    throw new Error(response?.message || 'Backend trả về dữ liệu không hợp lệ.');
  }
  return response.data;
}

export const authApi = {
  async login(credential: string, password: string): Promise<AuthUser> {
    const { data } = await backendClient.post<ApiResponse<BackendAuthUserDto>>('/auth/login', {
      credential,
      password,
    });
    return adaptBackendAuthUser(unwrap(data));
  },

  async getCurrentUser(): Promise<AuthUser> {
    const { data } = await backendClient.get<ApiResponse<BackendAuthUserDto>>('/auth/me');
    return adaptBackendAuthUser(unwrap(data));
  },

  async refreshSession(): Promise<void> {
    await refreshBackendSession();
  },

  async logout(): Promise<void> {
    await backendClient.post('/auth/logout');
  },

  async getProfile(): Promise<UserProfileDto> {
    const { data } = await backendClient.get<ApiResponse<UserProfileDto>>('/users/profile');
    return unwrap(data);
  },

  async updateProfile(payload: UpdateUserProfileDto): Promise<UserProfileDto> {
    const { data } = await backendClient.put<ApiResponse<UserProfileDto>>(
      '/users/profile',
      payload,
    );
    return unwrap(data);
  },

  async getProvinces(): Promise<AdministrativeUnitDto[]> {
    const { data } = await backendClient.get<ApiResponse<unknown>>('/provinces');
    return adaptAdministrativeUnits(unwrap(data));
  },

  async getWards(provinceCode: string): Promise<AdministrativeUnitDto[]> {
    const normalizedCode = provinceCode.trim();
    if (!normalizedCode) return [];
    const { data } = await backendClient.get<ApiResponse<unknown>>(
      `/provinces/${encodeURIComponent(normalizedCode)}/wards`,
    );
    return adaptAdministrativeUnits(unwrap(data));
  },
};
