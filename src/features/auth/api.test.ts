import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BACKEND_API_BASE_URL } from '../../services/api/backendClient';
import { authApi, adaptBackendAuthUser } from './api';
import { UnsupportedBackendRoleError } from './roles';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('authApi Backend contract', () => {
  it('gửi đúng credential/password và adapter không yêu cầu token hay permissions', async () => {
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/login`, async ({ request }) => {
        expect(await request.json()).toEqual({
          credential: 'person@example.test',
          password: 'safe-test-password',
        });
        expect(request.headers.get('authorization')).toBeNull();
        return HttpResponse.json({
          code: 200,
          message: 'Login successful',
          data: {
            userId: 'backend-user-1',
            email: 'person@example.test',
            name: 'Người dùng thử nghiệm',
            role: 'Citizen',
            accessTokenExpiresAt: '2026-07-21T12:30:00Z',
          },
        });
      }),
    );

    await expect(authApi.login('person@example.test', 'safe-test-password')).resolves.toEqual({
      userId: 'backend-user-1',
      email: 'person@example.test',
      name: 'Người dùng thử nghiệm',
      backendRole: 'Citizen',
      role: 'CITIZEN',
    });
  });

  it('chấp nhận /auth/me không có name và accessTokenExpiresAt', async () => {
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/auth/me`, () =>
        HttpResponse.json({
          code: 200,
          message: 'Success',
          data: {
            userId: 'backend-user-2',
            email: 'staff@example.test',
            role: 'Reception',
          },
        }),
      ),
    );

    await expect(authApi.getCurrentUser()).resolves.toMatchObject({
      userId: 'backend-user-2',
      name: null,
      role: 'RECEPTION_OFFICER',
    });
  });

  it('từ chối role lạ bằng lỗi được kiểm soát', () => {
    expect(() =>
      adaptBackendAuthUser({
        userId: 'backend-user-3',
        email: 'unknown@example.test',
        role: 'UnexpectedRole',
      }),
    ).toThrow(UnsupportedBackendRoleError);
  });

  it('chỉ đọc profile qua GET /users/profile', async () => {
    let method = '';
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/users/profile`, ({ request }) => {
        method = request.method;
        return HttpResponse.json({
          code: 200,
          message: 'Profile retrieved successfully',
          data: {
            userId: 'backend-user-1',
            name: 'Người dùng thử nghiệm',
            email: 'person@example.test',
            status: 'ACTIVE',
            role: 'Citizen',
            nationalIdVerified: false,
          },
        });
      }),
    );

    const profile = await authApi.getProfile();

    expect(method).toBe('GET');
    expect(profile).toMatchObject({ userId: 'backend-user-1', role: 'Citizen' });
  });

  it('đọc danh mục tỉnh và phường từ đúng endpoint Backend', async () => {
    let wardProvinceCode = '';
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/provinces`, ({ request }) => {
        expect(request.headers.get('authorization')).toBeNull();
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: [
            { code: '01', name: 'Hà Nội' },
            { code: '48', name: 'Đà Nẵng' },
          ],
        });
      }),
      http.get(`${BACKEND_API_BASE_URL}/provinces/:provinceCode/wards`, ({ params, request }) => {
        wardProvinceCode = String(params.provinceCode);
        expect(request.headers.get('authorization')).toBeNull();
        return HttpResponse.json({
          code: 200,
          message: 'Success',
          data: [{ code: '20194', name: 'Phường Hải Châu' }],
        });
      }),
    );

    await expect(authApi.getProvinces()).resolves.toEqual([
      { code: '01', name: 'Hà Nội' },
      { code: '48', name: 'Đà Nẵng' },
    ]);
    await expect(authApi.getWards('48')).resolves.toEqual([
      { code: '20194', name: 'Phường Hải Châu' },
    ]);
    expect(wardProvinceCode).toBe('48');
  });

  it('cập nhật profile qua PUT /users/profile mà không tạo Bearer header', async () => {
    const payload = {
      name: 'Người dùng đã cập nhật',
      dob: '1995-05-20',
      phone: '0901234567',
      provinceCode: '01',
      provinceName: 'Hà Nội',
      wardCode: '00001',
      wardName: 'Phường Ba Đình',
      specificAddress: 'Số 1 đường thử nghiệm',
    };

    server.use(
      http.put(`${BACKEND_API_BASE_URL}/users/profile`, async ({ request }) => {
        expect(request.headers.get('authorization')).toBeNull();
        expect(await request.json()).toEqual(payload);
        return HttpResponse.json({
          code: 200,
          message: 'Profile updated successfully',
          data: {
            userId: 'backend-user-1',
            ...payload,
            email: 'person@example.test',
            fullAddress: 'Số 1 đường thử nghiệm, Phường Ba Đình, Hà Nội',
            status: 'ACTIVE',
            role: 'Citizen',
            nationalIdVerified: false,
          },
        });
      }),
    );

    await expect(authApi.updateProfile(payload)).resolves.toMatchObject({
      userId: 'backend-user-1',
      name: 'Người dùng đã cập nhật',
      fullAddress: 'Số 1 đường thử nghiệm, Phường Ba Đình, Hà Nội',
    });
  });

  it('logout dùng POST /auth/logout', async () => {
    let method = '';
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/logout`, ({ request }) => {
        method = request.method;
        return HttpResponse.json({ code: 200, message: 'Logged out successfully' });
      }),
    );

    await authApi.logout();
    expect(method).toBe('POST');
  });

  it('refreshSession dùng POST /auth/refresh mà không gửi token Front-end', async () => {
    let method = '';
    let authorization: string | null = null;
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, ({ request }) => {
        method = request.method;
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ code: 200, message: 'Refreshed' });
      }),
    );

    await authApi.refreshSession();

    expect(method).toBe('POST');
    expect(authorization).toBeNull();
  });
});
