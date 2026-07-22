import { afterEach, describe, expect, it, vi } from 'vitest';

const BACKEND_URL = 'https://capstone-7t1q.onrender.com/capstone';

async function loadApiClient(mockApiEnabled: boolean, configuredBaseUrl: string) {
  vi.stubEnv('VITE_ENABLE_MOCK_API', String(mockApiEnabled));
  vi.stubEnv('VITE_API_BASE_URL', configuredBaseUrl);
  vi.resetModules();
  return (await import('./client')).apiClient;
}

async function loadWorkflowApiClient(mockApiEnabled: boolean, configuredBaseUrl: string) {
  vi.stubEnv('VITE_ENABLE_MOCK_API', String(mockApiEnabled));
  vi.stubEnv('VITE_API_BASE_URL', configuredBaseUrl);
  vi.resetModules();
  return (await import('./client')).workflowApiClient;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('apiClient routing', () => {
  it('keeps mock business requests on /api even when the configured URL points to Backend', async () => {
    const client = await loadApiClient(true, BACKEND_URL);

    expect(client.getUri({ url: '/policies' })).toBe('/api/policies');
  });

  it('honors the configured business API URL when MSW is disabled', async () => {
    const client = await loadApiClient(false, BACKEND_URL);

    expect(client.getUri({ url: '/policies' })).toBe(`${BACKEND_URL}/policies`);
  });

  it('falls back to /api when MSW and the configured business API URL are disabled', async () => {
    const client = await loadApiClient(false, '  ');

    expect(client.getUri({ url: '/policies' })).toBe('/api/policies');
  });

  it('keeps Application Workflow on MSW even when general business APIs use Backend', async () => {
    const client = await loadWorkflowApiClient(false, BACKEND_URL);

    expect(client.getUri({ url: '/applications' })).toBe('/api/applications');
  });
});
