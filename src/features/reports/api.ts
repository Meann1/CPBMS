import { apiClient } from '../../services/api/client';
import type { PaginatedResponse, Report } from '../../shared/types/domain';

export const reportsApi = {
  async list() {
    const response = await apiClient.get<PaginatedResponse<Report>>('/reports');
    return response.data.data;
  },
  async detail(id: string) {
    const response = await apiClient.get<{ data: Report }>(`/reports/${id}`);
    return response.data.data;
  },
  async create(values: Partial<Report> & { submit?: boolean }) {
    const response = await apiClient.post<{ data: Report }>('/reports', values);
    return response.data.data;
  },
  async update(id: string, values: Partial<Report> & { submit?: boolean }) {
    const response = await apiClient.patch<{ data: Report }>(`/reports/${id}`, values);
    return response.data.data;
  },
  async remove(id: string) {
    await apiClient.delete(`/reports/${id}`);
  },
  async export(id: string) {
    const response = await apiClient.post<{ data: { fileName: string; url: string } }>(
      `/reports/${id}/export`,
    );
    return response.data.data;
  },
};
