export interface AppraisalDocument {
  id: string;
  name: string;
  type: string;
  verified: boolean;
}

export interface AppraisalHistoryEntry {
  id: string;
  action: string;
  actor: string;
  role: string;
  timestamp: string;
  note?: string;
}

export interface AppraisalApplication {
  id: string;
  code: string;
  citizenName: string;
  citizenId?: string;
  policyName: string;
  status: string;
  workflowStage?: string;
  submittedAt: string;
  address?: string;
  householdSize?: number;
  documents: AppraisalDocument[];
  history: AppraisalHistoryEntry[];
  eligibilityResult?: string;
  benefitAmount?: number;
  appraisalNote?: string;
}

export interface AppraisalList {
  items: AppraisalApplication[];
  total: number;
}

export interface AppraisalMetric {
  key: string;
  label: string;
  value: number;
}

type RecordValue = Record<string, unknown>;

function unwrap(value: unknown): unknown {
  const record = value as RecordValue;
  return record && typeof record === 'object' && 'data' in record ? record.data : value;
}

function text(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function appraisalApplication(value: unknown, index = 0): AppraisalApplication {
  const record = (unwrap(value) ?? {}) as RecordValue;
  const citizen = (record.citizen ?? record.applicant ?? {}) as RecordValue;
  const policy = (record.policy ?? {}) as RecordValue;
  const documents = Array.isArray(record.documents) ? record.documents : [];
  const historySource = record.history ?? record.processingHistory;
  const history = Array.isArray(historySource) ? historySource : [];
  const calculation = (record.calculation ?? record.benefitCalculation ?? {}) as RecordValue;
  const appraisal = (record.appraisal ?? record.appraisalResult ?? {}) as RecordValue;
  return {
    id: text(record.id ?? record.applicationId, `APP-${index + 1}`),
    code: text(record.code ?? record.applicationCode, `HS-${index + 1}`),
    citizenName: text(record.citizenName ?? citizen.fullName, 'Chưa cập nhật'),
    citizenId: text(record.citizenId ?? citizen.citizenId) || undefined,
    policyName: text(record.policyName ?? policy.name, 'Chưa xác định chính sách'),
    status: text(record.publicStatus ?? record.status, 'UNDER_REVIEW'),
    workflowStage: text(record.workflowStage) || undefined,
    submittedAt: text(record.submittedAt ?? record.createdAt, new Date().toISOString()),
    address: text(record.address ?? citizen.address) || undefined,
    householdSize: typeof record.householdSize === 'number' ? record.householdSize : undefined,
    documents: documents.map((item, documentIndex) => {
      const document = (item ?? {}) as RecordValue;
      return {
        id: text(document.id, `DOC-${documentIndex + 1}`),
        name: text(document.name ?? document.fileName, `Tài liệu ${documentIndex + 1}`),
        type: text(document.type ?? document.documentType, 'Tài liệu hỗ trợ'),
        verified: Boolean(
          document.verified ?? document.ocrVerified ?? document.ocrStatus === 'VERIFIED',
        ),
      };
    }),
    history: history.map((item, historyIndex) => {
      const entry = (item ?? {}) as RecordValue;
      return {
        id: text(entry.id, `H-${historyIndex + 1}`),
        action: text(entry.action ?? entry.title, 'Cập nhật hồ sơ'),
        actor: text(entry.actorName ?? entry.userName, 'Hệ thống'),
        role: text(entry.actorRole ?? entry.role, 'SYSTEM'),
        timestamp: text(entry.timestamp ?? entry.createdAt, new Date().toISOString()),
        note: text(entry.note ?? entry.comment ?? entry.reason) || undefined,
      };
    }),
    eligibilityResult:
      text(record.appraisalConclusion ?? record.eligibilityResult ?? appraisal.eligibilityResult) ||
      undefined,
    benefitAmount:
      typeof record.benefitAmount === 'number'
        ? record.benefitAmount
        : typeof calculation.finalAmount === 'number'
          ? calculation.finalAmount
          : typeof calculation.amount === 'number'
            ? calculation.amount
            : undefined,
    appraisalNote: text(record.appraisalNote ?? appraisal.note) || undefined,
  };
}

export function appraisalList(value: unknown): AppraisalList {
  const payload = unwrap(value);
  if (Array.isArray(payload))
    return { items: payload.map(appraisalApplication), total: payload.length };
  const record = (payload ?? {}) as RecordValue;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.applications)
      ? record.applications
      : [];
  return {
    items: items.map(appraisalApplication),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}

export function appraisalDashboard(value: unknown): {
  metrics: AppraisalMetric[];
  recent: AppraisalApplication[];
} {
  const payload = (unwrap(value) ?? {}) as RecordValue;
  const rawMetrics = Array.isArray(payload.metrics) ? payload.metrics : [];
  const metrics = rawMetrics.map((item, index) => {
    const metric = (item ?? {}) as RecordValue;
    return {
      key: text(metric.key, `m-${index}`),
      label: text(metric.label ?? metric.title, `Chỉ số ${index + 1}`),
      value: Number(metric.value ?? metric.count ?? 0),
    };
  });
  if (!metrics.length) {
    metrics.push(
      {
        key: 'pending',
        label: 'Chờ thẩm định',
        value: Number(payload.pendingApplications ?? payload.pending ?? 0),
      },
      {
        key: 'supplement',
        label: 'Chờ bổ sung',
        value: Number(payload.supplementApplications ?? payload.overdue ?? 0),
      },
      {
        key: 'eligible',
        label: 'Đủ điều kiện',
        value: Number(payload.eligibleApplications ?? payload.completed ?? 0),
      },
      {
        key: 'submitted',
        label: 'Đã trình Trưởng phòng',
        value: Number(payload.submittedApplications ?? payload.completed ?? 0),
      },
    );
  }
  const recentSource = Array.isArray(payload.recent)
    ? payload.recent
    : Array.isArray(payload.recentApplications)
      ? payload.recentApplications
      : [];
  return { metrics, recent: recentSource.map(appraisalApplication) };
}
