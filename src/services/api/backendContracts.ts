import axios from 'axios';

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface AdminPage<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
}

export interface BackendPageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export class BackendApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: number = status,
  ) {
    super(message);
    this.name = 'BackendApiError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function responseMessage(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = responseMessage(item);
      if (message) return message;
    }
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  for (const key of ['message', 'detail', 'error', 'title']) {
    const candidate = value[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return undefined;
}

function fallbackMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Yêu cầu không hợp lệ. Vui lòng kiểm tra dữ liệu và thử lại.';
    case 401:
      return 'Phiên đăng nhập không còn hợp lệ. Vui lòng đăng nhập lại.';
    case 403:
      return 'Bạn không có quyền truy cập dữ liệu này.';
    case 404:
      return 'Không tìm thấy dữ liệu được yêu cầu.';
    default:
      return 'Dịch vụ hiện không thể xử lý yêu cầu. Vui lòng thử lại sau.';
  }
}

export function unwrapApiResponse<T>(response: ApiResponse<T>): T {
  if (!isRecord(response) || typeof response.code !== 'number') {
    throw new BackendApiError(500, 'Backend trả về dữ liệu không hợp lệ.');
  }
  if (response.code < 200 || response.code >= 300) {
    throw new BackendApiError(
      response.code,
      typeof response.message === 'string' && response.message.trim()
        ? response.message.trim()
        : fallbackMessage(response.code),
      response.code,
    );
  }
  return response.data;
}

export function mapAdminPage<T>(page: AdminPage<T>): BackendPageResult<T> {
  return {
    items: Array.isArray(page.items) ? page.items : [],
    page: page.page + 1,
    pageSize: page.size,
    total: page.totalElements,
    totalPages: page.totalPages,
  };
}

export function mapSpringPage<T>(page: SpringPage<T>): BackendPageResult<T> {
  return {
    items: Array.isArray(page.content) ? page.content : [],
    page: page.number + 1,
    pageSize: page.size,
    total: page.totalElements,
    totalPages: page.totalPages,
  };
}

export function normalizeBackendError(error: unknown): BackendApiError {
  if (error instanceof BackendApiError) return error;

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    const bodyCode =
      isRecord(body) && typeof body.code === 'number' ? body.code : status || 500;
    return new BackendApiError(
      status || 500,
      responseMessage(body) ?? (status ? fallbackMessage(status) : 'Không thể kết nối Backend.'),
      bodyCode,
    );
  }

  return new BackendApiError(
    500,
    error instanceof Error && error.message
      ? error.message
      : 'Dịch vụ hiện không thể xử lý yêu cầu. Vui lòng thử lại sau.',
  );
}

export function backendErrorDescription(error: unknown): string {
  return normalizeBackendError(error).message;
}
