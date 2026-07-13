import { apiClient } from '../../services/api/client';

export type ResourceRecord = Record<string, unknown> & { id: string };

export function unwrapItems<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ['items', 'data', 'records', 'results']) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

export function unwrapOne<T>(payload: unknown): T {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (record.data && typeof record.data === 'object') return record.data as T;
    if (record.item && typeof record.item === 'object') return record.item as T;
  }
  return payload as T;
}

export const managementApi = {
  async dashboard() {
    return (await apiClient.get('/dashboard/management')).data;
  },
  async list<T>(endpoint: string, params?: Record<string, unknown>) {
    return unwrapItems<T>((await apiClient.get(endpoint, { params })).data);
  },
  async detail<T>(endpoint: string, id: string) {
    return unwrapOne<T>((await apiClient.get(`${endpoint}/${encodeURIComponent(id)}`)).data);
  },
  async create<T>(endpoint: string, values: Record<string, unknown>) {
    return unwrapOne<T>((await apiClient.post(endpoint, values)).data);
  },
  async update<T>(endpoint: string, id: string, values: Record<string, unknown>) {
    return unwrapOne<T>(
      (await apiClient.patch(`${endpoint}/${encodeURIComponent(id)}`, values)).data,
    );
  },
  async postAction<T>(endpoint: string, values: Record<string, unknown>) {
    return unwrapOne<T>((await apiClient.post(endpoint, values)).data);
  },
};
