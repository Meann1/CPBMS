export const SYSTEM_ROLES = [
  'CITIZEN',
  'RECEPTION_OFFICER',
  'APPRAISAL_OFFICER',
  'HEAD_OF_DIVISION',
  'COMMUNE_LEADER',
  'RECORDS_CLERK',
  'MANAGEMENT_OFFICER',
  'SYSTEM_ADMINISTRATOR',
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PERMISSIONS = [
  'PROFILE_VIEW',
  'PROFILE_UPDATE',
  'PASSWORD_CHANGE',
  'POLICY_VIEW',
  'POLICY_CREATE',
  'POLICY_UPDATE',
  'POLICY_DEACTIVATE',
  'POLICY_PUBLISH',
  'POLICY_HISTORY_VIEW',
  'BENEFIT_RULE_VIEW',
  'BENEFIT_RULE_CONFIGURE',
  'BENEFIT_RULE_DEPRECATE',
  'ELIGIBILITY_CHECK',
  'APPLICATION_VIEW_OWN',
  'APPLICATION_CREATE',
  'APPLICATION_UPDATE_OWN_DRAFT',
  'APPLICATION_SUPPLEMENT_OWN',
  'APPLICATION_VIEW',
  'APPLICATION_INTAKE',
  'APPLICATION_INTAKE_VIEW',
  'APPLICATION_INTAKE_CREATE',
  'APPLICATION_INTAKE_UPDATE',
  'APPLICATION_INTAKE_CANCEL',
  'APPLICATION_REQUEST_SUPPLEMENT_AT_INTAKE',
  'APPLICATION_TRANSFER_TO_APPRAISAL',
  'DOCUMENT_MANAGE',
  'DOCUMENT_OCR',
  'OCR_VERIFY',
  'RECEIPT_EXPORT',
  'APPLICATION_APPRAISE',
  'ELIGIBILITY_EVALUATE',
  'BENEFIT_CALCULATE',
  'BENEFIT_OVERRIDE',
  'APPLICATION_REQUEST_SUPPLEMENT_AT_APPRAISAL',
  'APPLICATION_REJECT_AT_APPRAISAL',
  'APPLICATION_SUBMIT_TO_HEAD',
  'APPRAISAL_HISTORY_VIEW',
  'APPLICATION_REVIEW_AS_HEAD',
  'APPLICATION_REJECT_AS_HEAD',
  'APPLICATION_SUBMIT_TO_COMMUNE_LEADER',
  'APPLICATION_FINAL_REVIEW',
  'APPLICATION_FINAL_APPROVE',
  'APPLICATION_REJECT_AS_FINAL',
  'APPLICATION_RETURN_FOR_REREVIEW',
  'DECISION_DIGITALLY_SIGN',
  'DECISION_ISSUE',
  'RESULT_PUBLISH',
  'OFFICIAL_DOCUMENT_VIEW',
  'OFFICIAL_DOCUMENT_MANAGE',
  'OFFICIAL_DOCUMENT_CREATE',
  'OFFICIAL_DOCUMENT_UPDATE_DRAFT',
  'OFFICIAL_DOCUMENT_CORRECT',
  'OFFICIAL_DOCUMENT_RETRACT',
  'APPLICATION_ARCHIVE',
  'ARCHIVE_VIEW',
  'BENEFICIARY_VIEW',
  'BENEFICIARY_CREATE',
  'BENEFICIARY_UPDATE',
  'BENEFICIARY_STATUS_UPDATE',
  'BENEFIT_TERMINATE',
  'BENEFIT_HISTORY_VIEW',
  'BENEFICIARY_DIGITIZE',
  'SPONSOR_VIEW',
  'SPONSOR_MANAGE',
  'FUNDING_VIEW',
  'FUNDING_MANAGE',
  'FUNDING_RECORD_CREATE',
  'FUNDING_ALLOCATE',
  'SUPPORT_ITEM_VIEW',
  'SUPPORT_ITEM_RECEIVE',
  'INVENTORY_MANAGE',
  'INBOUND_RECEIPT_CREATE',
  'INBOUND_RECEIPT_POST',
  'INVENTORY_VIEW',
  'INVENTORY_ADJUST',
  'ITEM_ALLOCATION_PLAN_CREATE',
  'ITEM_DISTRIBUTE',
  'DISTRIBUTION_CONFIRM',
  'DISTRIBUTION_HISTORY_VIEW',
  'REPORT_VIEW',
  'REPORT_CREATE',
  'REPORT_UPDATE_DRAFT',
  'REPORT_DELETE_DRAFT',
  'REPORT_EXPORT',
  'NOTIFICATION_VIEW',
  'CHATBOT_USE',
  'SUPPORT_REQUEST_CREATE',
  'FEEDBACK_CREATE',
  'SYSTEM_MONITOR_VIEW',
  'USER_MANAGE',
  'USER_VIEW',
  'USER_CREATE',
  'USER_UPDATE',
  'USER_DEACTIVATE',
  'ROLE_MANAGE',
  'PERMISSION_MANAGE',
  'WORKFLOW_MANAGE',
  'SYSTEM_CONFIGURE',
  'INTEGRATION_CONFIGURE',
  'AUDIT_LOG_VIEW',
  'BACKUP_MANAGE',
  'RESTORE_MANAGE',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const USER_STATUSES = ['ACTIVE', 'INACTIVE', 'LOCKED', 'PENDING_VERIFICATION'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  citizenId?: string;
  role: SystemRole;
  permissions?: Permission[];
  status: UserStatus;
  title: string;
  administrativeArea: string;
  avatarUrl?: string;
  failedLoginAttempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export const PUBLIC_APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'SUPPLEMENT_REQUIRED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'DECISION_ISSUED',
  'ARCHIVED',
  'CANCELLED',
] as const;

export type ApplicationPublicStatus = (typeof PUBLIC_APPLICATION_STATUSES)[number];

export const WORKFLOW_STAGES = [
  'DRAFT',
  'INTAKE',
  'APPRAISAL',
  'HEAD_REVIEW',
  'FINAL_APPROVAL',
  'SIGNING',
  'RECORDS_ISSUANCE',
  'RESULT_PUBLICATION',
  'ARCHIVED',
  'REJECTED',
  'CANCELLED',
  'RETURNED_FOR_REREVIEW',
] as const;

export type WorkflowStage = (typeof WORKFLOW_STAGES)[number];

export const APPLICATION_TRANSITION_ACTIONS = [
  'SUBMIT_APPLICATION',
  'CONFIRM_OCR',
  'CANCEL_INTAKE',
  'REQUEST_SUPPLEMENT_AT_INTAKE',
  'REQUEST_SUPPLEMENT_AT_APPRAISAL',
  'SUBMIT_SUPPLEMENT',
  'TRANSFER_TO_APPRAISAL',
  'REJECT_AT_APPRAISAL',
  'SUBMIT_TO_HEAD',
  'REJECT_AS_HEAD',
  'SUBMIT_TO_COMMUNE_LEADER',
  'REJECT_AS_FINAL',
  'RETURN_FOR_REREVIEW',
  'FINAL_APPROVE',
  'BEGIN_SIGNING',
  'SIGN_DECISION',
  'ISSUE_DECISION',
  'PUBLISH_RESULT',
  'ARCHIVE_APPLICATION',
] as const;

export type ApplicationTransitionAction = (typeof APPLICATION_TRANSITION_ACTIONS)[number];

export interface ProcessingHistoryEntry {
  id: string;
  applicationId: string;
  actorId: string;
  actorName: string;
  actorRole: SystemRole;
  actorTitle: string;
  action: string;
  previousPublicStatus: ApplicationPublicStatus;
  newPublicStatus: ApplicationPublicStatus;
  previousStage: WorkflowStage;
  newStage: WorkflowStage;
  timestamp: string;
  comment?: string;
}

export interface ApplicationDocument {
  id: string;
  applicationId: string;
  name: string;
  category: string;
  mimeType: string;
  size: number;
  storageUrl: string;
  uploadedAt: string;
  uploadedBy: string;
  required: boolean;
  ocrStatus: 'NOT_STARTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'VERIFIED';
  ocrText?: string;
  ocrConfidence?: number;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface BenefitCalculation {
  id: string;
  applicationId: string;
  benefitRuleId: string;
  benefitRuleVersion: number;
  formula: string;
  parameters: Record<string, number>;
  calculatedAmount: number;
  finalAmount: number;
  overrideReason?: string;
  calculatedAt: string;
  calculatedBy: string;
}

export interface SupplementRequest {
  id: string;
  applicationId: string;
  requestedBy: string;
  requestedByRole: 'RECEPTION_OFFICER' | 'APPRAISAL_OFFICER';
  returnStage: 'INTAKE' | 'APPRAISAL';
  reason: string;
  requiredDocuments: string[];
  deadline: string;
  status: 'OPEN' | 'SUBMITTED' | 'EXPIRED';
  createdAt: string;
  submittedAt?: string;
}

export interface Application {
  id: string;
  code: string;
  citizenId: string;
  citizenUserId: string;
  citizenName: string;
  policyId: string;
  policyCode: string;
  policyName: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  submissionChannel: 'ONLINE' | 'IN_PERSON' | 'LEGACY';
  publicStatus: ApplicationPublicStatus;
  workflowStage: WorkflowStage;
  currentHandlerRole: SystemRole | null;
  assignedUserId?: string;
  householdSize: number;
  monthlyIncome: number;
  details: string;
  documents: ApplicationDocument[];
  supplementRequests: SupplementRequest[];
  calculation?: BenefitCalculation;
  appraisalConclusion?: 'ELIGIBLE' | 'INELIGIBLE' | 'PENDING';
  appraisalNote?: string;
  headOpinion?: string;
  finalDecision?: 'APPROVED' | 'REJECTED' | 'PENDING';
  decisionDocumentId?: string;
  resultPublishedAt?: string;
  rejectionReason?: string;
  history: ProcessingHistoryEntry[];
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const POLICY_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE', 'SCHEDULED_DEACTIVATION'] as const;
export type PolicyStatus = (typeof POLICY_STATUSES)[number];

export interface Policy {
  id: string;
  code: string;
  name: string;
  category: 'NCC' | 'BTXH' | 'OTHER';
  summary: string;
  description: string;
  legalBasis: string;
  issuer: string;
  effectiveDate: string;
  expiryDate?: string;
  applicableAreas: string[];
  requiredDocuments: string[];
  status: PolicyStatus;
  published: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface BenefitRule {
  id: string;
  policyId: string;
  code: string;
  name: string;
  version: number;
  eligibilityConditions: string[];
  formula: string;
  supportLevel: number;
  effectiveDate: string;
  expiryDate?: string;
  priority: number;
  status: 'DRAFT' | 'ACTIVE' | 'DEPRECATED';
  usedInCalculation: boolean;
}

export interface OfficialDocument {
  id: string;
  applicationId: string;
  documentCode: string;
  title: string;
  status: 'DRAFT' | 'SIGNED' | 'ISSUED' | 'RETRACTED' | 'ARCHIVED';
  version: number;
  fileUrl: string;
  signedAt?: string;
  signedBy?: string;
  issuedAt?: string;
  issuedBy?: string;
  retractionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BenefitHistoryEntry {
  id: string;
  beneficiaryId: string;
  type: 'CASH' | 'ITEM' | 'STATUS_CHANGE' | 'TERMINATION';
  description: string;
  amount?: number;
  occurredAt: string;
  sourceReference: string;
}

export interface Beneficiary {
  id: string;
  code: string;
  citizenId: string;
  fullName: string;
  policyId: string;
  category: 'NCC' | 'BTXH' | 'OTHER';
  status: 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';
  effectiveDate: string;
  address: string;
  phone: string;
  householdMembers: number;
  sourceApplicationId?: string;
  legacyDossierVerified: boolean;
  benefitHistory: BenefitHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Sponsor {
  id: string;
  code: string;
  name: string;
  type: 'INDIVIDUAL' | 'ORGANIZATION' | 'GOVERNMENT';
  organizationIdentity?: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface FundingRecord {
  id: string;
  code: string;
  sponsorId?: string;
  sourceName: string;
  amount: number;
  availableBalance: number;
  receivedDate: string;
  purpose: string;
  receiptStatus: 'DRAFT' | 'CONFIRMED';
  evidenceName?: string;
  createdAt: string;
}

export interface FundingAllocation {
  id: string;
  fundingRecordId: string;
  beneficiaryId?: string;
  programName?: string;
  amount: number;
  purpose: string;
  allocationDate: string;
  createdBy: string;
}

export interface SupportItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  condition: string;
  source: string;
  onHand: number;
  reserved: number;
  available: number;
  updatedAt: string;
}

export interface InboundReceipt {
  id: string;
  code: string;
  sponsorId?: string;
  itemId: string;
  quantity: number;
  evidenceName: string;
  status: 'DRAFT' | 'POSTED';
  receivedDate: string;
  postedAt?: string;
  postedBy?: string;
}

export interface ItemAllocationPlan {
  id: string;
  code: string;
  itemId: string;
  beneficiaryId: string;
  plannedQuantity: number;
  status: 'DRAFT' | 'CONFIRMED' | 'COMPLETED';
  plannedDate: string;
  createdBy: string;
}

export interface ItemDistribution {
  id: string;
  code: string;
  allocationPlanId: string;
  beneficiaryId: string;
  itemId: string;
  quantity: number;
  distributionDate: string;
  issuingOfficerId: string;
  status: 'DISTRIBUTED' | 'CONFIRMED';
  confirmedAt?: string;
}

export interface Report {
  id: string;
  code: string;
  title: string;
  type: string;
  ownerId: string;
  ownerRole: SystemRole;
  periodFrom: string;
  periodTo: string;
  notes: string;
  status: 'DRAFT' | 'SUBMITTED';
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  content: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  read: boolean;
  deepLink?: string;
  deliveryStatus: 'DELIVERED' | 'PENDING_EXTERNAL' | 'FAILED_EXTERNAL';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
}

export interface SupportRequest {
  id: string;
  code: string;
  userId?: string;
  requesterName: string;
  contact: string;
  category: 'SUPPORT' | 'FEEDBACK' | 'COMPLAINT';
  subject: string;
  content: string;
  attachmentName?: string;
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: SystemRole;
  action: string;
  entityType: string;
  entityId: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  summary: string;
  timestamp: string;
}

export interface BackupRecord {
  id: string;
  code: string;
  type: 'FULL' | 'PARTIAL';
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CORRUPTED';
  sizeBytes?: number;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
}

export interface ServiceConfiguration {
  provider: string;
  enabled: boolean;
  endpointLabel: string;
  health: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE';
  maskedCredential: string;
}

export interface SystemConfiguration {
  passwordMinLength: number;
  maxLoginAttempts: number;
  verificationCodeMinutes: number;
  maximumUploadSizeMb: number;
  allowedUploadTypes: string[];
  backupSchedule: 'MANUAL' | 'DAILY' | 'WEEKLY';
  email: ServiceConfiguration;
  sms: ServiceConfiguration;
  ocr: ServiceConfiguration;
}

export interface OcrJob {
  id: string;
  applicationId: string;
  documentId: string;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'VERIFIED';
  extractedFields: Record<string, string>;
  confidence: number;
  startedAt: string;
  completedAt?: string;
}

export type MockScenario =
  | 'success'
  | 'empty'
  | 'validation-error'
  | 'business-error'
  | 'forbidden'
  | 'server-error'
  | 'ocr-failure'
  | 'signature-failure'
  | 'notification-failure'
  | 'backup-failure';

export interface MockDatabase {
  schemaVersion: number;
  scenario: MockScenario;
  session: AuthSession | null;
  users: User[];
  policies: Policy[];
  benefitRules: BenefitRule[];
  applications: Application[];
  officialDocuments: OfficialDocument[];
  beneficiaries: Beneficiary[];
  sponsors: Sponsor[];
  fundingRecords: FundingRecord[];
  fundingAllocations: FundingAllocation[];
  supportItems: SupportItem[];
  inboundReceipts: InboundReceipt[];
  allocationPlans: ItemAllocationPlan[];
  distributions: ItemDistribution[];
  reports: Report[];
  notifications: Notification[];
  chatMessages: ChatMessage[];
  supportRequests: SupportRequest[];
  auditLogs: AuditLog[];
  backups: BackupRecord[];
  ocrJobs: OcrJob[];
  configuration: SystemConfiguration;
}

export interface DashboardSummary {
  total: number;
  pending: number;
  completed: number;
  rejected: number;
  overdue: number;
  recentActivities: Array<{ id: string; title: string; timestamp: string }>;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  messageId?: `MSG-${string}`;
  fieldErrors?: Record<string, string>;
}

export interface TransitionResult {
  allowed: boolean;
  action: ApplicationTransitionAction;
  nextStage?: WorkflowStage;
  nextPublicStatus?: ApplicationPublicStatus;
  nextHandlerRole?: SystemRole | null;
  reason?: string;
}
