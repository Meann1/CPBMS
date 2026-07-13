type DataRecord = Record<string, unknown>;

export interface RecordsApplication {
  id: string;
  code: string;
  citizenName: string;
  citizenId?: string;
  policyName: string;
  status: string;
  workflowStage?: string;
  benefitAmount?: number;
  decisionId?: string;
  decisionCode?: string;
  decisionTitle?: string;
  signedAt?: string;
  issuedAt?: string;
  publishedAt?: string;
  archivedAt?: string;
  documents: Array<{ id: string; name: string; type: string; signed: boolean }>;
}

function unwrap(value: unknown) {
  const record = value as DataRecord;
  return record && typeof record === 'object' && 'data' in record ? record.data : value;
}
function text(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function recordsApplication(value: unknown, index = 0): RecordsApplication {
  const record = (unwrap(value) ?? {}) as DataRecord;
  const citizen = (record.citizen ?? record.applicant ?? {}) as DataRecord;
  const policy = (record.policy ?? {}) as DataRecord;
  const decision = (record.decision ?? record.officialDocument ?? {}) as DataRecord;
  const calculation = (record.calculation ?? record.benefitCalculation ?? {}) as DataRecord;
  const documents = Array.isArray(record.documents) ? record.documents : [];
  return {
    id: text(record.id ?? record.applicationId, `APP-${index + 1}`),
    code: text(record.code ?? record.applicationCode, `HS-${index + 1}`),
    citizenName: text(record.citizenName ?? citizen.fullName, 'Chưa cập nhật'),
    citizenId: text(record.citizenId ?? citizen.citizenId) || undefined,
    policyName: text(record.policyName ?? policy.name, 'Chưa xác định chính sách'),
    status: text(record.publicStatus ?? record.status, 'APPROVED'),
    workflowStage: text(record.workflowStage) || undefined,
    benefitAmount:
      typeof record.benefitAmount === 'number'
        ? record.benefitAmount
        : typeof calculation.finalAmount === 'number'
          ? calculation.finalAmount
          : typeof calculation.amount === 'number'
            ? calculation.amount
            : undefined,
    decisionId: text(record.decisionDocumentId ?? record.decisionId ?? decision.id) || undefined,
    decisionCode: text(record.decisionCode ?? decision.code) || undefined,
    decisionTitle: text(record.decisionTitle ?? decision.title) || undefined,
    signedAt: text(record.signedAt ?? decision.signedAt) || undefined,
    issuedAt: text(record.issuedAt ?? decision.issuedAt) || undefined,
    publishedAt: text(record.resultPublishedAt ?? record.publishedAt) || undefined,
    archivedAt:
      text(record.archivedAt) ||
      (record.workflowStage === 'ARCHIVED' ? text(record.updatedAt) || undefined : undefined),
    documents: documents.map((item, docIndex) => {
      const doc = (item ?? {}) as DataRecord;
      return {
        id: text(doc.id, `DOC-${docIndex + 1}`),
        name: text(doc.name ?? doc.fileName, `Tài liệu ${docIndex + 1}`),
        type: text(doc.type ?? doc.documentType, 'Tài liệu'),
        signed: Boolean(doc.signed ?? doc.signatureStatus === 'SIGNED'),
      };
    }),
  };
}

export function recordsList(value: unknown) {
  const payload = unwrap(value);
  if (Array.isArray(payload))
    return { items: payload.map(recordsApplication), total: payload.length };
  const record = (payload ?? {}) as DataRecord;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.applications)
      ? record.applications
      : [];
  return {
    items: items.map(recordsApplication),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}
