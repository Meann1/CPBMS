export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'PENDING_INTAKE_REVIEW'
  | 'INTAKE_DRAFT'
  | 'INTAKE_COMPLETE'
  | 'WAITING_FOR_ADDITIONAL_DOCUMENTS'
  | 'SUPPLEMENT_REQUIRED'
  | 'UNDER_REVIEW'
  | 'PENDING_REVIEW'
  | 'PENDING_APPRAISAL'
  | 'PENDING_HEAD_REVIEW'
  | 'PENDING_FINAL_APPROVAL'
  | 'FINAL_APPROVED'
  | 'APPROVED'
  | 'SIGNED'
  | 'DECISION_ISSUED'
  | 'RESULT_PUBLISHED'
  | 'ARCHIVED'
  | 'REJECTED'
  | 'CANCELLED'
  | string;

export type ApplicationWorkflowStage =
  | 'DRAFT'
  | 'INTAKE'
  | 'APPRAISAL'
  | 'HEAD_REVIEW'
  | 'FINAL_APPROVAL'
  | 'SIGNING'
  | 'RECORDS_ISSUANCE'
  | 'RESULT_PUBLICATION'
  | 'ARCHIVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'RETURNED_FOR_REREVIEW'
  | string;

export interface Policy {
  id: string;
  code: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  categoryCode?: string;
  targetGroup: string;
  benefit: string;
  status: string;
  published: boolean;
  effectiveFrom?: string;
  effectiveTo?: string;
  applicationDeadline?: string;
  processingDays?: number;
  area?: string;
  legalBasis?: string;
  contact?: string;
  eligibilityConditions: string[];
  requiredDocuments: string[];
  incomeLimit?: number;
}

export interface ApplicationDocument {
  id: string;
  name: string;
  fileName: string;
  type?: string;
  size?: number;
  url?: string;
  uploadedAt?: string;
  status?: string;
  required?: boolean;
}

export interface ProcessingHistoryEntry {
  id: string;
  action: string;
  description: string;
  status?: string;
  timestamp: string;
  actorName?: string;
  actorRole?: string;
  comment?: string;
}

export interface SupplementRequest {
  reason: string;
  requiredDocuments: string[];
  deadline?: string;
  requestedAt?: string;
  status?: string;
}

export interface CitizenApplication {
  id: string;
  code: string;
  policyId: string;
  policyTitle: string;
  status: ApplicationStatus;
  workflowStage?: ApplicationWorkflowStage;
  submittedAt?: string;
  updatedAt?: string;
  createdAt?: string;
  applicantName?: string;
  citizenId?: string;
  dateOfBirth?: string;
  phone?: string;
  email?: string;
  address?: string;
  householdSize?: number;
  monthlyIncome?: number;
  householdNote?: string;
  submissionChannel?: string;
  documents: ApplicationDocument[];
  history: ProcessingHistoryEntry[];
  supplementRequest?: SupplementRequest;
  rejectionReason?: string;
  decision?: {
    code?: string;
    issuedAt?: string;
    signedAt?: string;
    documentUrl?: string;
  };
}

export interface CitizenNotification {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  read: boolean;
  type?: string;
  applicationId?: string;
}

export interface CitizenDashboard {
  totalApplications: number;
  processingApplications: number;
  supplementApplications: number;
  completedApplications: number;
  unreadNotifications: number;
  recentApplications: CitizenApplication[];
  recentNotifications: CitizenNotification[];
  recommendedPolicies: Policy[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PolicyFilters {
  search?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}

export interface ApplicationFilters {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export interface ApplicationFormPayload {
  policyId: string;
  applicantName?: string;
  fullName?: string;
  citizenId?: string;
  dateOfBirth?: string;
  phone?: string;
  email?: string;
  address?: string;
  householdSize?: number;
  monthlyIncome?: number;
  householdNote?: string;
  submissionChannel: 'ONLINE';
  documents: Array<{
    id?: string;
    name: string;
    fileName: string;
    type: string;
    size: number;
    url?: string;
    uploadedAt?: string;
    required?: boolean;
    ocrStatus?: string;
  }>;
}

export interface CreateApplicationPayload extends ApplicationFormPayload {
  mode: 'DRAFT' | 'SUBMIT';
}

export type UpdateApplicationPayload = ApplicationFormPayload;

export interface ApplicationTransitionPayload {
  action: string;
  comment?: string;
  documents?: Array<{
    name: string;
    fileName: string;
    type: string;
    size: number;
  }>;
  [key: string]: unknown;
}

export interface ChatMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
  relevantPolicies?: Array<{ id: string; title: string }>;
}

export interface ChatResponse {
  message: ChatMessage;
}

export interface SupportRequestPayload {
  subject: string;
  category: string;
  content: string;
  contactEmail?: string;
  contactPhone?: string;
  attachment?: {
    name: string;
    type: string;
    size: number;
  };
  attachmentName?: string;
  contact?: string;
}

export const SUPPORT_REQUEST_CATEGORIES = [
  'APPLICATION_GUIDANCE',
  'POLICY_CLARIFICATION',
  'TECHNICAL_ISSUE',
] as const;

export type SupportRequestCategory = (typeof SUPPORT_REQUEST_CATEGORIES)[number];

export interface CreateBackendSupportRequestPayload {
  subject: string;
  category: SupportRequestCategory;
  content: string;
}

export interface SupportRequestResult {
  id: string;
  referenceNumber?: string;
  status: string;
  submissionDate?: string;
}

export interface CitizenSupportRequest {
  id: string;
  referenceNumber?: string;
  category: SupportRequestCategory;
  subject: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | string;
  submissionDate?: string;
}
