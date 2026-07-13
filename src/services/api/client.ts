import axios from 'axios';

export const SESSION_TOKEN_KEY = 'commune-policy-beneficiary.session-token';
const LEGACY_SESSION_TOKEN_KEY = 'commune-demo-token';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  try {
    const token =
      localStorage.getItem(SESSION_TOKEN_KEY) ?? localStorage.getItem(LEGACY_SESSION_TOKEN_KEY);
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    // Storage may be unavailable in SSR/tests; unauthenticated endpoints still work.
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      try {
        localStorage.removeItem(SESSION_TOKEN_KEY);
        localStorage.removeItem(LEGACY_SESSION_TOKEN_KEY);
      } catch {
        // Ignore storage failures.
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
