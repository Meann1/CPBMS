type Data = Record<string, unknown>;

export interface FinalApplication {
  id: string;
  code: string;
  citizenName: string;
  citizenId?: string;
  policyName: string;
  status: string;
  workflowStage?: string;
  submittedAt: string;
  eligibilityResult?: string;
  benefitAmount?: number;
  appraisalNote?: string;
  headOpinion?: string;
  decisionId?: string;
  decisionCode?: string;
  signedAt?: string;
  documents: Array<{ id: string; name: string; verified: boolean }>;
  history: Array<{
    id: string;
    action: string;
    actor: string;
    role: string;
    timestamp: string;
    note?: string;
  }>;
}

function unwrap(value: unknown) {
  const record = value as Data;
  return record && typeof record === 'object' && 'data' in record ? record.data : value;
}
function text(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function finalApplication(value: unknown, index = 0): FinalApplication {
  const record = (unwrap(value) ?? {}) as Data;
  const citizen = (record.citizen ?? record.applicant ?? {}) as Data;
  const policy = (record.policy ?? {}) as Data;
  const appraisal = (record.appraisal ?? record.appraisalResult ?? {}) as Data;
  const head = (record.headReview ?? {}) as Data;
  const calculation = (record.calculation ?? record.benefitCalculation ?? {}) as Data;
  const decision = (record.decision ?? record.officialDocument ?? {}) as Data;
  const documents = Array.isArray(record.documents) ? record.documents : [];
  const rawHistory = record.history ?? record.processingHistory;
  const history = Array.isArray(rawHistory) ? rawHistory : [];
  return {
    id: text(record.id ?? record.applicationId, `APP-${index + 1}`),
    code: text(record.code ?? record.applicationCode, `HS-${index + 1}`),
    citizenName: text(record.citizenName ?? citizen.fullName, 'Chưa cập nhật'),
    citizenId: text(record.citizenId ?? citizen.citizenId) || undefined,
    policyName: text(record.policyName ?? policy.name, 'Chưa xác định chính sách'),
    status: text(record.publicStatus ?? record.status, 'UNDER_REVIEW'),
    workflowStage: text(record.workflowStage) || undefined,
    submittedAt: text(record.submittedAt ?? record.createdAt, new Date().toISOString()),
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
    headOpinion: text(record.headOpinion ?? head.opinion ?? head.note) || undefined,
    decisionId: text(record.decisionId ?? decision.id) || undefined,
    decisionCode: text(record.decisionCode ?? decision.code) || undefined,
    signedAt: text(record.signedAt ?? decision.signedAt) || undefined,
    documents: documents.map((item, docIndex) => {
      const doc = (item ?? {}) as Data;
      return {
        id: text(doc.id, `DOC-${docIndex + 1}`),
        name: text(doc.name ?? doc.fileName, `Tài liệu ${docIndex + 1}`),
        verified: Boolean(doc.verified ?? doc.ocrVerified ?? doc.ocrStatus === 'VERIFIED'),
      };
    }),
    history: history.map((item, historyIndex) => {
      const entry = (item ?? {}) as Data;
      return {
        id: text(entry.id, `H-${historyIndex + 1}`),
        action: text(entry.action ?? entry.title, 'Cập nhật hồ sơ'),
        actor: text(entry.actorName ?? entry.userName, 'Hệ thống'),
        role: text(entry.actorRole ?? entry.role, 'SYSTEM'),
        timestamp: text(entry.timestamp ?? entry.createdAt, new Date().toISOString()),
        note: text(entry.note ?? entry.comment ?? entry.reason) || undefined,
      };
    }),
  };
}

export function finalList(value: unknown) {
  const payload = unwrap(value);
  if (Array.isArray(payload))
    return { items: payload.map(finalApplication), total: payload.length };
  const record = (payload ?? {}) as Data;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.applications)
      ? record.applications
      : [];
  return {
    items: items.map(finalApplication),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}
