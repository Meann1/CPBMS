type DataRecord = Record<string, unknown>;

export interface HeadApplication {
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
  documents: Array<{ id: string; name: string; verified: boolean }>;
  history: Array<{ id: string; action: string; actor: string; timestamp: string; note?: string }>;
}

export interface PolicyRecord {
  id: string;
  code: string;
  name: string;
  category: string;
  status: string;
  effectiveDate: string;
  expiryDate?: string;
  legalBasis?: string;
  applicableArea?: string;
  description?: string;
  published: boolean;
}

export interface BenefitRuleRecord {
  id: string;
  policyId: string;
  name: string;
  version: string;
  formula: string;
  rate: number;
  effectiveDate: string;
  status: string;
}

function unwrap(value: unknown) {
  const record = value as DataRecord;
  return record && typeof record === 'object' && 'data' in record ? record.data : value;
}

function text(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function headApplication(value: unknown, index = 0): HeadApplication {
  const record = (unwrap(value) ?? {}) as DataRecord;
  const citizen = (record.citizen ?? record.applicant ?? {}) as DataRecord;
  const policy = (record.policy ?? {}) as DataRecord;
  const appraisal = (record.appraisal ?? record.appraisalResult ?? {}) as DataRecord;
  const calculation = (record.calculation ?? record.benefitCalculation ?? {}) as DataRecord;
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
    documents: documents.map((item, documentIndex) => {
      const document = (item ?? {}) as DataRecord;
      return {
        id: text(document.id, `DOC-${documentIndex + 1}`),
        name: text(document.name ?? document.fileName, `Tài liệu ${documentIndex + 1}`),
        verified: Boolean(
          document.verified ?? document.ocrVerified ?? document.ocrStatus === 'VERIFIED',
        ),
      };
    }),
    history: history.map((item, historyIndex) => {
      const entry = (item ?? {}) as DataRecord;
      return {
        id: text(entry.id, `H-${historyIndex + 1}`),
        action: text(entry.action ?? entry.title, 'Cập nhật hồ sơ'),
        actor: text(entry.actorName ?? entry.userName, 'Hệ thống'),
        timestamp: text(entry.timestamp ?? entry.createdAt, new Date().toISOString()),
        note: text(entry.note ?? entry.comment ?? entry.reason) || undefined,
      };
    }),
  };
}

export function headApplicationList(value: unknown) {
  const payload = unwrap(value);
  if (Array.isArray(payload)) return { items: payload.map(headApplication), total: payload.length };
  const record = (payload ?? {}) as DataRecord;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.applications)
      ? record.applications
      : [];
  return {
    items: items.map(headApplication),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}

export function policyRecord(value: unknown, index = 0): PolicyRecord {
  const record = (unwrap(value) ?? {}) as DataRecord;
  return {
    id: text(record.id ?? record.policyId, `POL-${index + 1}`),
    code: text(record.code ?? record.policyCode, `CS-${index + 1}`),
    name: text(record.name ?? record.policyName, 'Chưa đặt tên'),
    category: text(record.category ?? record.policyCategory, 'Khác'),
    status: text(record.status, 'DRAFT'),
    effectiveDate: text(record.effectiveDate, new Date().toISOString().slice(0, 10)),
    expiryDate: text(record.expiryDate) || undefined,
    legalBasis: text(record.legalBasis ?? record.legalReference) || undefined,
    applicableArea: text(record.applicableArea) || undefined,
    description: text(record.description) || undefined,
    published: Boolean(record.published ?? record.publicationStatus === 'PUBLISHED'),
  };
}

export function policyList(value: unknown) {
  const payload = unwrap(value);
  if (Array.isArray(payload)) return { items: payload.map(policyRecord), total: payload.length };
  const record = (payload ?? {}) as DataRecord;
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.policies)
      ? record.policies
      : [];
  return {
    items: items.map(policyRecord),
    total: typeof record.total === 'number' ? record.total : items.length,
  };
}

export function benefitRule(value: unknown, index = 0): BenefitRuleRecord {
  const record = (unwrap(value) ?? {}) as DataRecord;
  return {
    id: text(record.id ?? record.ruleId, `RULE-${index + 1}`),
    policyId: text(record.policyId),
    name: text(record.name ?? record.ruleName, `Quy tắc ${index + 1}`),
    version: text(record.version, '1.0'),
    formula: text(record.formula ?? record.calculationFormula, '0'),
    rate: Number(record.rate ?? record.supportLevel ?? 0),
    effectiveDate: text(record.effectiveDate, new Date().toISOString().slice(0, 10)),
    status: text(record.status, 'DRAFT'),
  };
}

export function benefitRuleList(value: unknown) {
  const payload = unwrap(value);
  const source = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as DataRecord)?.items)
      ? ((payload as DataRecord).items as unknown[])
      : Array.isArray((payload as DataRecord)?.rules)
        ? ((payload as DataRecord).rules as unknown[])
        : [];
  return source.map(benefitRule);
}
