import type {
  CitizenApplication,
  CitizenDashboard,
  CitizenNotification,
  ChatResponse,
  PaginatedResult,
  Policy,
  ProcessingHistoryEntry,
  SupportRequestResult,
} from './types';

type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function first(source: UnknownRecord, keys: string[]): unknown {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
}

function text(source: UnknownRecord, keys: string[], fallback = ''): string {
  const value = first(source, keys);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

function number(source: UnknownRecord, keys: string[], fallback = 0): number {
  const value = first(source, keys);
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(source: UnknownRecord, keys: string[], fallback = false): boolean {
  const value = first(source, keys);
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringList(value: unknown): string[] {
  return list(value)
    .map((item) => {
      if (typeof item === 'string') return item;
      const itemRecord = record(item);
      return text(itemRecord, ['name', 'title', 'label', 'description', 'documentName']);
    })
    .filter(Boolean);
}

function categoryLabel(value: string) {
  const labels: Record<string, string> = {
    NCC: 'Người có công',
    BTXH: 'Bảo trợ xã hội',
    OTHER: 'Chính sách khác',
  };
  return labels[value] ?? value;
}

export function unwrapPayload(payload: unknown): unknown {
  let current = payload;
  for (let index = 0; index < 3; index += 1) {
    const currentRecord = record(current);
    if ('data' in currentRecord && currentRecord.data !== current) {
      current = currentRecord.data;
      continue;
    }
    break;
  }
  return current;
}

function collection(payload: unknown): unknown[] {
  const unwrapped = unwrapPayload(payload);
  if (Array.isArray(unwrapped)) return unwrapped;
  const source = record(unwrapped);
  for (const key of ['items', 'content', 'results', 'records', 'rows', 'list']) {
    if (Array.isArray(source[key])) return source[key] as unknown[];
  }
  return [];
}

function nestedRecord(source: UnknownRecord, keys: string[]): UnknownRecord {
  return record(first(source, keys));
}

export function normalizePolicy(value: unknown): Policy {
  const source = record(unwrapPayload(value));
  const categoryCode = text(source, ['category', 'categoryCode', 'policyCategory'], 'OTHER');
  const eligibility = first(source, [
    'eligibilityConditions',
    'eligibilityRules',
    'conditions',
    'criteria',
  ]);
  const documents = first(source, [
    'requiredDocuments',
    'documentChecklist',
    'documents',
    'requiredDocumentTypes',
  ]);
  const status = text(source, ['status', 'publicationStatus'], 'PUBLISHED');
  return {
    id: text(source, ['id', 'policyId', 'uuid', 'code']),
    code: text(source, ['code', 'policyCode'], 'CS-CHUA-CAP'),
    title: text(source, ['title', 'name', 'policyName'], 'Chính sách an sinh'),
    summary: text(source, ['summary', 'shortDescription', 'excerpt', 'description']),
    description: text(source, ['description', 'content', 'details', 'summary']),
    category: categoryLabel(text(source, ['categoryName'], categoryCode)),
    categoryCode,
    targetGroup: text(
      source,
      ['targetGroup', 'beneficiaryGroup', 'audience'],
      'Công dân đủ điều kiện',
    ),
    benefit: text(source, ['benefit', 'benefitDescription', 'supportLevel', 'subsidy']),
    status,
    published: bool(
      source,
      ['published', 'isPublished'],
      status === 'PUBLISHED' || status === 'ACTIVE',
    ),
    effectiveFrom:
      text(source, ['effectiveFrom', 'effectiveDate', 'startDate', 'validFrom']) || undefined,
    effectiveTo: text(source, ['effectiveTo', 'endDate', 'validTo']) || undefined,
    applicationDeadline: text(source, ['applicationDeadline', 'deadline']) || undefined,
    processingDays: number(source, ['processingDays', 'processingTimeDays']) || undefined,
    area:
      text(source, ['area', 'applicableArea', 'administrativeArea']) ||
      stringList(first(source, ['applicableAreas'])).join(', ') ||
      undefined,
    legalBasis: text(source, ['legalBasis', 'legalDocument', 'legalReference']) || undefined,
    contact: text(source, ['contact', 'contactInformation', 'supportContact']) || undefined,
    eligibilityConditions: stringList(eligibility),
    requiredDocuments: stringList(documents),
    incomeLimit: number(source, ['incomeLimit', 'monthlyIncomeLimit']) || undefined,
  };
}

function normalizeDocument(value: unknown, index: number) {
  const source = record(value);
  const fileName = text(source, ['fileName', 'name', 'originalName'], `Tài liệu ${index + 1}`);
  return {
    id: text(source, ['id', 'documentId', 'uuid'], `document-${index}`),
    name: text(source, ['documentName', 'title', 'name'], fileName),
    fileName,
    type: text(source, ['type', 'mimeType', 'contentType']) || undefined,
    size: number(source, ['size', 'fileSize']) || undefined,
    url: text(source, ['url', 'previewUrl', 'downloadUrl', 'fileUrl', 'storageUrl']) || undefined,
    uploadedAt: text(source, ['uploadedAt', 'createdAt']) || undefined,
    status: text(source, ['status', 'verificationStatus', 'ocrStatus']) || undefined,
    required: bool(source, ['required', 'isRequired']),
  };
}

function normalizeHistory(value: unknown, index: number): ProcessingHistoryEntry {
  const source = record(value);
  return {
    id: text(source, ['id', 'historyId', 'uuid'], `history-${index}`),
    action: text(source, ['action', 'actionLabel', 'event'], 'Cập nhật hồ sơ'),
    description: text(
      source,
      ['description', 'details', 'note', 'comment', 'action'],
      'Cập nhật hồ sơ',
    ),
    status: text(source, ['newStatus', 'newPublicStatus', 'status', 'toStatus']) || undefined,
    timestamp: text(
      source,
      ['timestamp', 'createdAt', 'actionAt', 'date'],
      new Date().toISOString(),
    ),
    actorName: text(source, ['actorName', 'userName', 'performedBy']) || undefined,
    actorRole: text(source, ['actorRole', 'role', 'jobTitle', 'actorTitle']) || undefined,
    comment: text(source, ['comment', 'reason', 'note']) || undefined,
  };
}

export function normalizeApplication(value: unknown): CitizenApplication {
  const source = record(unwrapPayload(value));
  const applicant = nestedRecord(source, ['applicant', 'citizen', 'applicantInformation']);
  const policy = nestedRecord(source, ['policy', 'policyInfo']);
  let supplement = nestedRecord(source, [
    'supplementRequest',
    'additionalDocumentRequest',
    'latestSupplementRequest',
  ]);
  if (!Object.keys(supplement).length) {
    const supplementRequests = list(first(source, ['supplementRequests']));
    const openRequest = supplementRequests.find((request) => {
      const requestRecord = record(request);
      return text(requestRecord, ['status']) === 'OPEN';
    });
    supplement = record(openRequest ?? supplementRequests.at(-1));
  }
  const decision = nestedRecord(source, ['decision', 'officialDecision', 'resultDocument']);
  const id = text(source, ['id', 'applicationId', 'uuid', 'code']);
  return {
    id,
    code: text(source, ['code', 'applicationCode', 'referenceNumber'], id || 'HS-CHUA-CAP'),
    policyId: text(source, ['policyId'], text(policy, ['id', 'policyId'])),
    policyTitle: text(
      source,
      ['policyTitle', 'policyName'],
      text(policy, ['title', 'name'], 'Chính sách an sinh'),
    ),
    status: text(source, ['publicStatus', 'status', 'applicationStatus'], 'DRAFT'),
    workflowStage: text(source, ['workflowStage', 'stage', 'currentStage']) || undefined,
    submittedAt: text(source, ['submittedAt', 'submissionDate']) || undefined,
    updatedAt: text(source, ['updatedAt', 'lastUpdated', 'modifiedAt']) || undefined,
    createdAt: text(source, ['createdAt']) || undefined,
    applicantName:
      text(
        source,
        ['applicantName', 'fullName', 'citizenName'],
        text(applicant, ['fullName', 'name']),
      ) || undefined,
    citizenId:
      text(
        source,
        ['citizenId', 'identityNumber'],
        text(applicant, ['citizenId', 'identityNumber']),
      ) || undefined,
    dateOfBirth:
      text(source, ['dateOfBirth'], text(applicant, ['dateOfBirth', 'dob'])) || undefined,
    phone:
      text(source, ['phone', 'contactPhone'], text(applicant, ['phone', 'phoneNumber'])) ||
      undefined,
    email: text(source, ['email', 'contactEmail'], text(applicant, ['email'])) || undefined,
    address:
      text(source, ['address'], text(applicant, ['address', 'residentialAddress'])) || undefined,
    householdSize: number(source, ['householdSize', 'householdMembers']) || undefined,
    monthlyIncome: number(source, ['monthlyIncome', 'householdIncome']) || undefined,
    householdNote: text(source, ['details', 'householdNote', 'notes']) || undefined,
    submissionChannel: text(source, ['submissionChannel', 'channel']) || undefined,
    documents: list(first(source, ['documents', 'supportingDocuments', 'attachments'])).map(
      normalizeDocument,
    ),
    history: list(first(source, ['history', 'processingHistory', 'timeline', 'statusHistory'])).map(
      normalizeHistory,
    ),
    supplementRequest: Object.keys(supplement).length
      ? {
          reason: text(supplement, ['reason', 'description', 'content']),
          requiredDocuments: stringList(
            first(supplement, ['requiredDocuments', 'documentList', 'missingDocuments']),
          ),
          deadline: text(supplement, ['deadline', 'dueDate', 'expiresAt']) || undefined,
          requestedAt: text(supplement, ['requestedAt', 'createdAt']) || undefined,
          status: text(supplement, ['status']) || undefined,
        }
      : undefined,
    rejectionReason: text(source, ['rejectionReason', 'reason']) || undefined,
    decision: Object.keys(decision).length
      ? {
          code: text(decision, ['code', 'documentCode', 'decisionCode']) || undefined,
          issuedAt: text(decision, ['issuedAt', 'issueDate']) || undefined,
          signedAt: text(decision, ['signedAt', 'signatureDate']) || undefined,
          documentUrl: text(decision, ['documentUrl', 'url', 'fileUrl']) || undefined,
        }
      : undefined,
  };
}

export function normalizeNotification(value: unknown): CitizenNotification {
  const source = record(value);
  return {
    id: text(source, ['id', 'notificationId', 'uuid']),
    title: text(source, ['title', 'subject'], 'Thông báo'),
    content: text(source, ['content', 'message', 'body', 'description']),
    createdAt: text(source, ['createdAt', 'sentAt', 'date', 'timestamp'], new Date().toISOString()),
    read: bool(source, ['read', 'isRead'], text(source, ['status']) === 'READ'),
    type: text(source, ['type', 'notificationType']) || undefined,
    applicationId:
      text(source, ['applicationId', 'referenceId']) ||
      text(source, ['deepLink']).match(/\/applications\/([^/?#]+)/)?.[1] ||
      undefined,
  };
}

function pagination<T>(payload: unknown, mapper: (value: unknown) => T): PaginatedResult<T> {
  const unwrapped = unwrapPayload(payload);
  const outer = record(payload);
  const source = Array.isArray(first(outer, ['data'])) ? outer : record(unwrapped);
  const items = collection(unwrapped).map(mapper);
  const paginationRecord = nestedRecord(source, ['pagination', 'pageInfo', 'meta']);
  return {
    items,
    total: number(
      source,
      ['total', 'totalElements', 'count'],
      number(paginationRecord, ['total', 'totalElements'], items.length),
    ),
    page: number(
      source,
      ['page', 'pageNumber', 'current'],
      number(paginationRecord, ['page', 'current'], 1),
    ),
    pageSize: number(
      source,
      ['pageSize', 'size', 'limit'],
      number(paginationRecord, ['pageSize', 'size', 'limit'], Math.max(items.length, 10)),
    ),
  };
}

export function normalizePolicyList(payload: unknown) {
  return pagination(payload, normalizePolicy);
}

export function normalizeApplicationList(payload: unknown) {
  return pagination(payload, normalizeApplication);
}

export function normalizeNotificationList(payload: unknown) {
  return pagination(payload, normalizeNotification);
}

export function normalizeDashboard(payload: unknown): CitizenDashboard {
  const source = record(unwrapPayload(payload));
  const metrics = nestedRecord(source, ['metrics', 'summary', 'statistics', 'stats']);
  const recentApplications = list(
    first(source, ['recentApplications', 'applications', 'latestApplications']),
  ).map(normalizeApplication);
  const recentNotifications = list(
    first(source, ['recentNotifications', 'notifications', 'latestNotifications']),
  ).map(normalizeNotification);
  const recommendedPolicies = list(
    first(source, ['recommendedPolicies', 'policies', 'featuredPolicies']),
  ).map(normalizePolicy);
  const metric = (keys: string[], fallback = 0) =>
    number(source, keys, number(metrics, keys, fallback));
  return {
    totalApplications: metric(
      ['totalApplications', 'applicationCount', 'total'],
      recentApplications.length,
    ),
    processingApplications: metric([
      'processingApplications',
      'inProgressApplications',
      'processing',
      'pending',
    ]),
    supplementApplications: metric([
      'supplementApplications',
      'supplementRequired',
      'waitingSupplement',
      'overdue',
    ]),
    completedApplications: metric(['completedApplications', 'approvedApplications', 'completed']),
    unreadNotifications: metric(
      ['unreadNotifications', 'unreadNotificationCount'],
      recentNotifications.filter((item) => !item.read).length,
    ),
    recentApplications,
    recentNotifications,
    recommendedPolicies,
  };
}

export function normalizeChatResponse(payload: unknown): ChatResponse {
  const source = record(unwrapPayload(payload));
  const messageSource = Object.keys(nestedRecord(source, ['message', 'response', 'reply'])).length
    ? nestedRecord(source, ['message', 'response', 'reply'])
    : source;
  const rawContent = first(source, ['answer', 'reply', 'response']);
  const relevant = list(first(source, ['relevantPolicies', 'policies', 'references']));
  return {
    message: {
      id: text(messageSource, ['id', 'messageId'], `assistant-${Date.now()}`),
      role: 'ASSISTANT',
      content:
        text(messageSource, ['content', 'answer', 'text', 'message']) ||
        (typeof rawContent === 'string' ? rawContent : 'Tôi chưa tìm thấy thông tin phù hợp.'),
      createdAt: text(messageSource, ['createdAt', 'timestamp'], new Date().toISOString()),
      relevantPolicies: relevant.map((item) => {
        const policy = record(item);
        return {
          id: text(policy, ['id', 'policyId', 'code']),
          title: text(policy, ['title', 'name', 'policyName'], 'Xem chính sách liên quan'),
        };
      }),
    },
  };
}

export function normalizeSupportResult(payload: unknown): SupportRequestResult {
  const source = record(unwrapPayload(payload));
  const id = text(source, ['id', 'requestId', 'uuid']);
  return {
    id,
    referenceNumber: text(source, ['trackingCode', 'code', 'referenceNumber']) || undefined,
    status: text(source, ['status'], 'SUBMITTED'),
    submissionDate: text(source, ['submissionDate', 'createdAt', 'submittedAt']) || undefined,
  };
}
