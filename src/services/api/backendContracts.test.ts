import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import {
  BackendApiError,
  mapAdminPage,
  mapSpringPage,
  normalizeBackendError,
  unwrapApiResponse,
} from './backendContracts';

describe('real Backend contract helpers', () => {
  it('unwraps the verified API response wrapper', () => {
    expect(unwrapApiResponse({ code: 200, message: 'Success', data: { id: 7 } })).toEqual({
      id: 7,
    });
  });

  it('preserves an empty successful data value', () => {
    expect(unwrapApiResponse<null>({ code: 200, message: 'Success', data: null })).toBeNull();
  });

  it('maps the Admin items page from 0-based to 1-based pagination', () => {
    expect(
      mapAdminPage({
        items: ['one'],
        page: 1,
        size: 10,
        totalElements: 21,
        totalPages: 3,
      }),
    ).toEqual({ items: ['one'], page: 2, pageSize: 10, total: 21, totalPages: 3 });
  });

  it('maps the Spring content page independently', () => {
    expect(
      mapSpringPage({
        content: ['support'],
        number: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    ).toEqual({ items: ['support'], page: 1, pageSize: 20, total: 1, totalPages: 1 });
  });

  it.each([400, 401, 403, 404])('normalizes HTTP %s and preserves the Backend message', (status) => {
    const error = new AxiosError(
      'request failed',
      undefined,
      undefined,
      undefined,
      {
        status,
        statusText: 'Error',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { code: status, message: `Backend ${status}` },
      },
    );
    expect(normalizeBackendError(error)).toMatchObject({
      status,
      code: status,
      message: `Backend ${status}`,
    });
  });

  it('handles an unexpected 500 without exposing a raw response object', () => {
    const normalized = normalizeBackendError({ internal: { stack: 'secret' } });
    expect(normalized).toBeInstanceOf(BackendApiError);
    expect(normalized.status).toBe(500);
    expect(normalized.message).not.toContain('secret');
  });

  it('rejects a body-level error code even when transport succeeded', () => {
    expect(() =>
      unwrapApiResponse({ code: 403, message: 'Access denied.', data: null }),
    ).toThrow('Access denied.');
  });
});
