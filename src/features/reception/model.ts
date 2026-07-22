export type UnknownRecord = Record<string, unknown>;

export interface DashboardMetric {
  key: string;
  label: string;
  value: number;
  tone?: string;
}

export interface DashboardData {
  metrics: DashboardMetric[];
  recent: ApplicationRecord[];
}

export interface DocumentRecord {
  id: string;
  name: string;
  type: string;
  status: string;
  uploadedAt?: string;
  verified?: boolean;
}

export interface HistoryRecord {
  id: string;
  action: string;
  actorName: string;
  actorRole: string;
  timestamp: string;
  note?: string;
}

export interface ApplicationRecord {
  id: string;
  code: string;
  citizenName: string;
  citizenId?: string;
  phone?: string;
  address?: string;
  policyName: string;
  policyId?: string;
  status: string;
  workflowStage?: string;
  submittedAt: string;
  dueDate?: string;
  channel?: string;
  notes?: string;
  documents: DocumentRecord[];
  history: HistoryRecord[];
}

export interface ApplicationList {
  items: ApplicationRecord[];
  total: number;
}

export interface ApplicationQuery {
  search?: string;
  status?: string;
  workflowStage?: string;
  page?: number;
  pageSize?: number;
}

export interface IntakeInput {
  citizenOwnerId?: string;
  citizenName: string;
  citizenId: string;
  phone: string;
  address: string;
  policyId: string;
  notes?: string;
}

export interface OcrResult {
  jobId: string;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  confidence?: number;
  extracted: Record<string, string>;
  message?: string;
}

export interface TransitionInput {
  action: string;
  reason?: string;
  comment?: string;
  deadline?: string;
  requiredDocuments?: string[];
  payload?: UnknownRecord;
}

export function unwrapPayload<T>(value: unknown): T {
  const record = value as UnknownRecord;
  if (record && typeof record === 'object' && 'data' in record) {
    return record.data as T;
  }
  return value as T;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

function bool(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

export function normalizeDocument(value: unknown, index = 0): DocumentRecord {
  const item = (value ?? {}) as UnknownRecord;
  const ocrStatus = text(item.ocrStatus);
  return {
    id: text(item.id ?? item.documentId, `DOC-${index + 1}`),
    name: text(item.name ?? item.fileName ?? item.title, `Tài liệu ${index + 1}`),
    type: text(item.type ?? item.documentType, 'Tài liệu hỗ trợ'),
    status: text(item.status, ocrStatus || (bool(item.verified) ? 'VERIFIED' : 'UPLOADED')),
    uploadedAt: text(item.uploadedAt ?? item.createdAt) || undefined,
    verified: bool(item.verified) ?? (ocrStatus === 'VERIFIED' ? true : undefined),
  };
}

export function normalizeHistory(value: unknown, index = 0): HistoryRecord {
  const item = (value ?? {}) as UnknownRecord;
  return {
    id: text(item.id, `HIS-${index + 1}`),
    action: text(item.action ?? item.title, 'Cập nhật hồ sơ'),
    actorName: text(item.actorName ?? item.userName, 'Hệ thống'),
    actorRole: text(item.actorRole ?? item.role, 'SYSTEM'),
    timestamp: text(item.timestamp ?? item.createdAt, new Date().toISOString()),
    note: text(item.note ?? item.comment ?? item.reason) || undefined,
  };
}

export function normalizeApplication(value: unknown, index = 0): ApplicationRecord {
  const item = (value ?? {}) as UnknownRecord;
  const citizen = (item.citizen ?? item.applicant ?? {}) as UnknownRecord;
  const policy = (item.policy ?? {}) as UnknownRecord;
  const documents = Array.isArray(item.documents) ? item.documents : [];
  const history = Array.isArray(item.history ?? item.processingHistory)
    ? ((item.history ?? item.processingHistory) as unknown[])
    : [];
  return {
    id: text(item.id ?? item.applicationId, `APP-${index + 1}`),
    code: text(item.code ?? item.applicationCode, `HS-${String(index + 1).padStart(4, '0')}`),
    citizenName: text(item.citizenName ?? item.applicantName ?? citizen.fullName, 'Chưa cập nhật'),
    citizenId: text(item.citizenId ?? citizen.citizenId) || undefined,
    phone: text(item.contactPhone ?? item.phone ?? citizen.phone) || undefined,
    address: text(item.address ?? citizen.address) || undefined,
    policyName: text(item.policyName ?? policy.name, 'Chưa xác định chính sách'),
    policyId: text(item.policyId ?? policy.id) || undefined,
    status: text(item.publicStatus ?? item.status, 'SUBMITTED'),
    workflowStage: text(item.workflowStage) || undefined,
    submittedAt: text(item.submittedAt ?? item.createdAt, new Date().toISOString()),
    dueDate: text(item.dueDate) || undefined,
    channel: text(item.channel ?? item.submissionChannel) || undefined,
    notes: text(item.details ?? item.notes ?? item.description) || undefined,
    documents: documents.map(normalizeDocument),
    history: history.map(normalizeHistory),
  };
}

export function normalizeList(value: unknown): ApplicationList {
  const payload = unwrapPayload<unknown>(value);
  if (Array.isArray(payload)) {
    return { items: payload.map(normalizeApplication), total: payload.length };
  }
  const record = (payload ?? {}) as UnknownRecord;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.applications)
      ? record.applications
      : [];
  return {
    items: items.map(normalizeApplication),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}

export function normalizeDashboard(value: unknown): DashboardData {
  const payload = unwrapPayload<unknown>(value);
  const record = (payload ?? {}) as UnknownRecord;
  const rawMetrics = Array.isArray(record.metrics) ? record.metrics : [];
  const metrics = rawMetrics.map((entry, index) => {
    const metric = (entry ?? {}) as UnknownRecord;
    return {
      key: text(metric.key, `metric-${index}`),
      label: text(metric.label ?? metric.title, `Chỉ số ${index + 1}`),
      value: Number(metric.value ?? metric.count ?? 0),
      tone: text(metric.tone) || undefined,
    };
  });
  if (!metrics.length) {
    const defaults = [
      ['total', 'Tổng hồ sơ', record.totalApplications ?? record.total],
      ['pending', 'Chờ tiếp nhận', record.pendingApplications ?? record.pending],
      ['supplement', 'Chờ bổ sung', record.supplementApplications ?? record.overdue],
      ['transferred', 'Đã chuyển thẩm định', record.transferredApplications ?? record.completed],
    ] as const;
    defaults.forEach(([key, label, raw]) =>
      metrics.push({ key, label, value: Number(raw ?? 0), tone: undefined }),
    );
  }
  const recent = Array.isArray(record.recent)
    ? record.recent.map(normalizeApplication)
    : Array.isArray(record.recentApplications)
      ? record.recentApplications.map(normalizeApplication)
      : [];
  return { metrics, recent };
}
