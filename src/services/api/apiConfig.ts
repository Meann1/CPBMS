export const MOCK_API_BASE_URL = '/api';

export function parseMockApiEnabled(value: unknown): boolean {
  return (
    String(value ?? 'true')
      .trim()
      .toLowerCase() === 'true'
  );
}

interface BusinessApiBaseUrlOptions {
  mockApiEnabled: boolean;
  configuredBaseUrl?: string;
}

export function resolveBusinessApiBaseUrl({
  mockApiEnabled,
  configuredBaseUrl,
}: BusinessApiBaseUrlOptions): string {
  if (mockApiEnabled) return MOCK_API_BASE_URL;
  return configuredBaseUrl?.trim() || MOCK_API_BASE_URL;
}

export const MOCK_API_ENABLED = parseMockApiEnabled(import.meta.env.VITE_ENABLE_MOCK_API);

export const BUSINESS_API_BASE_URL = resolveBusinessApiBaseUrl({
  mockApiEnabled: MOCK_API_ENABLED,
  configuredBaseUrl: import.meta.env.VITE_API_BASE_URL,
});
