import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios';

const DEFAULT_BACKEND_API_BASE_URL = 'https://capstone-7t1q.onrender.com/capstone';

export const BACKEND_API_BASE_URL = (
  import.meta.env.VITE_BACKEND_API_BASE_URL || DEFAULT_BACKEND_API_BASE_URL
).replace(/\/+$/, '');

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _authRetry?: boolean;
}

interface BackendClientEvents {
  onSessionExpired?: () => void;
  onForbidden?: () => void;
}

const authRefreshExcludedPaths = ['/auth/login', '/auth/refresh', '/auth/logout'];
const globalForbiddenExcludedPaths = ['/auth/login', '/auth/refresh', '/auth/logout'];

let events: BackendClientEvents = {};
let refreshPromise: Promise<void> | null = null;

export function setBackendClientEvents(nextEvents: BackendClientEvents): () => void {
  events = nextEvents;
  return () => {
    if (events === nextEvents) events = {};
  };
}

function requestPath(config?: InternalAxiosRequestConfig): string {
  if (!config?.url) return '';
  try {
    return new URL(config.url, config.baseURL ?? BACKEND_API_BASE_URL).pathname.replace(
      /\/capstone(?=\/)/,
      '',
    );
  } catch {
    return config.url;
  }
}

function pathMatches(path: string, candidates: readonly string[]): boolean {
  return candidates.some((candidate) => path === candidate || path.endsWith(candidate));
}

function createClient(): AxiosInstance {
  return axios.create({
    baseURL: BACKEND_API_BASE_URL,
    timeout: 15_000,
    withCredentials: true,
    headers: { 'Content-Type': 'application/json' },
  });
}

export const backendClient = createClient();
const refreshClient = createClient();

export function refreshBackendSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post('/auth/refresh')
      .then(() => undefined)
      .catch((error: unknown) => {
        events.onSessionExpired?.();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

backendClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const config = error.config as RetryableRequestConfig | undefined;
    const path = requestPath(config);

    if (status === 401 && config?._authRetry) {
      events.onSessionExpired?.();
      return Promise.reject(error);
    }

    if (
      status === 403 &&
      !pathMatches(path, globalForbiddenExcludedPaths)
    ) {
      events.onForbidden?.();
      return Promise.reject(error);
    }

    if (
      status !== 401 ||
      !config ||
      config._authRetry ||
      pathMatches(path, authRefreshExcludedPaths)
    ) {
      return Promise.reject(error);
    }

    config._authRetry = true;
    await refreshBackendSession();
    return backendClient.request(config);
  },
);

export default backendClient;
