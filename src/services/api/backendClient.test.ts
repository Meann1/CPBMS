import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BACKEND_API_BASE_URL,
  backendClient,
  setBackendClientEvents,
} from './backendClient';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  server.resetHandlers();
  setBackendClientEvents({});
});

afterAll(() => server.close());

describe('backendClient cookie session', () => {
  it('luôn gửi credentials và không tạo Authorization header', async () => {
    let authorization: string | null = null;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/probe`, ({ request }) => {
        authorization = request.headers.get('authorization');
        return HttpResponse.json({ ok: true });
      }),
    );

    await backendClient.get('/probe');

    expect(backendClient.defaults.withCredentials).toBe(true);
    expect(authorization).toBeNull();
  });

  it('refresh thành công rồi chạy lại request cũ đúng một lần', async () => {
    let refreshed = false;
    let protectedCalls = 0;
    let refreshCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/protected-resource`, () => {
        protectedCalls += 1;
        return refreshed
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ code: 401 }, { status: 401 });
      }),
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, () => {
        refreshCalls += 1;
        refreshed = true;
        return HttpResponse.json({ code: 200, data: {} });
      }),
    );

    const response = await backendClient.get<{ ok: boolean }>('/protected-resource');

    expect(response.data.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(2);
  });

  it('gộp nhiều lỗi 401 đồng thời vào một refresh single-flight', async () => {
    let refreshed = false;
    let refreshCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/concurrent-resource`, () =>
        refreshed
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ code: 401 }, { status: 401 }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, async () => {
        refreshCalls += 1;
        await delay(30);
        refreshed = true;
        return HttpResponse.json({ code: 200, data: {} });
      }),
    );

    const responses = await Promise.all([
      backendClient.get('/concurrent-resource'),
      backendClient.get('/concurrent-resource'),
      backendClient.get('/concurrent-resource'),
    ]);

    expect(responses).toHaveLength(3);
    expect(refreshCalls).toBe(1);
  });

  it('phát tín hiệu hết session một lần khi refresh thất bại', async () => {
    const onSessionExpired = vi.fn();
    setBackendClientEvents({ onSessionExpired });
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/expired-resource`, () =>
        HttpResponse.json({ code: 401 }, { status: 401 }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, () =>
        HttpResponse.json({ code: 401 }, { status: 401 }),
      ),
    );

    await expect(backendClient.get('/expired-resource')).rejects.toBeDefined();

    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('xóa session khi request vẫn trả 401 sau refresh thành công', async () => {
    const onSessionExpired = vi.fn();
    setBackendClientEvents({ onSessionExpired });
    let protectedCalls = 0;
    server.use(
      http.get(`${BACKEND_API_BASE_URL}/still-expired-resource`, () => {
        protectedCalls += 1;
        return HttpResponse.json({ code: 401 }, { status: 401 });
      }),
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, () =>
        HttpResponse.json({ code: 200, data: {} }),
      ),
    );

    await expect(backendClient.get('/still-expired-resource')).rejects.toBeDefined();

    expect(protectedCalls).toBe(2);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('không refresh login và không biến 403 thành logout', async () => {
    const onSessionExpired = vi.fn();
    const onForbidden = vi.fn();
    let refreshCalls = 0;
    setBackendClientEvents({ onSessionExpired, onForbidden });
    server.use(
      http.post(`${BACKEND_API_BASE_URL}/auth/login`, () =>
        HttpResponse.json({ code: 401 }, { status: 401 }),
      ),
      http.post(`${BACKEND_API_BASE_URL}/auth/refresh`, () => {
        refreshCalls += 1;
        return HttpResponse.json({ code: 200 });
      }),
      http.get(`${BACKEND_API_BASE_URL}/forbidden-resource`, () =>
        HttpResponse.json({ code: 10020 }, { status: 403 }),
      ),
    );

    await expect(backendClient.post('/auth/login', {})).rejects.toBeDefined();
    await expect(backendClient.get('/forbidden-resource')).rejects.toBeDefined();

    expect(refreshCalls).toBe(0);
    expect(onForbidden).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });
});
