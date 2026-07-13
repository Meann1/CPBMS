import { MESSAGES } from '../constants/messages';
import type {
  Application,
  ApplicationPublicStatus,
  ApplicationTransitionAction,
  Permission,
  SystemRole,
  TransitionResult,
  User,
  WorkflowStage,
} from '../types/domain';

const sharedAccountPermissions = ['PROFILE_VIEW', 'PROFILE_UPDATE', 'PASSWORD_CHANGE'] as const;
const sharedReportPermissions = [
  'REPORT_VIEW',
  'REPORT_CREATE',
  'REPORT_UPDATE_DRAFT',
  'REPORT_DELETE_DRAFT',
  'REPORT_EXPORT',
] as const;

export const rolePermissions: Record<SystemRole, readonly Permission[]> = {
  CITIZEN: [
    ...sharedAccountPermissions,
    'POLICY_VIEW',
    'ELIGIBILITY_CHECK',
    'APPLICATION_VIEW_OWN',
    'APPLICATION_CREATE',
    'APPLICATION_UPDATE_OWN_DRAFT',
    'APPLICATION_SUPPLEMENT_OWN',
    'NOTIFICATION_VIEW',
    'CHATBOT_USE',
    'SUPPORT_REQUEST_CREATE',
    'FEEDBACK_CREATE',
  ],
  RECEPTION_OFFICER: [
    ...sharedAccountPermissions,
    ...sharedReportPermissions,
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
    'NOTIFICATION_VIEW',
  ],
  APPRAISAL_OFFICER: [
    ...sharedAccountPermissions,
    ...sharedReportPermissions,
    'APPLICATION_VIEW',
    'APPLICATION_APPRAISE',
    'ELIGIBILITY_EVALUATE',
    'BENEFIT_CALCULATE',
    'APPLICATION_REQUEST_SUPPLEMENT_AT_APPRAISAL',
    'APPLICATION_REJECT_AT_APPRAISAL',
    'APPLICATION_SUBMIT_TO_HEAD',
    'APPRAISAL_HISTORY_VIEW',
    'NOTIFICATION_VIEW',
  ],
  HEAD_OF_DIVISION: [
    ...sharedAccountPermissions,
    ...sharedReportPermissions,
    'APPLICATION_VIEW',
    'APPLICATION_REVIEW_AS_HEAD',
    'APPLICATION_REJECT_AS_HEAD',
    'APPLICATION_SUBMIT_TO_COMMUNE_LEADER',
    'POLICY_VIEW',
    'POLICY_CREATE',
    'POLICY_UPDATE',
    'POLICY_DEACTIVATE',
    'POLICY_PUBLISH',
    'POLICY_HISTORY_VIEW',
    'BENEFIT_RULE_VIEW',
    'BENEFIT_RULE_CONFIGURE',
    'BENEFIT_RULE_DEPRECATE',
    'NOTIFICATION_VIEW',
  ],
  COMMUNE_LEADER: [
    ...sharedAccountPermissions,
    ...sharedReportPermissions,
    'APPLICATION_VIEW',
    'APPLICATION_FINAL_REVIEW',
    'APPLICATION_FINAL_APPROVE',
    'APPLICATION_REJECT_AS_FINAL',
    'APPLICATION_RETURN_FOR_REREVIEW',
    'DECISION_DIGITALLY_SIGN',
    'OFFICIAL_DOCUMENT_VIEW',
    'NOTIFICATION_VIEW',
  ],
  RECORDS_CLERK: [
    ...sharedAccountPermissions,
    'OFFICIAL_DOCUMENT_VIEW',
    'OFFICIAL_DOCUMENT_MANAGE',
    'OFFICIAL_DOCUMENT_CREATE',
    'OFFICIAL_DOCUMENT_UPDATE_DRAFT',
    'OFFICIAL_DOCUMENT_CORRECT',
    'OFFICIAL_DOCUMENT_RETRACT',
    'DECISION_ISSUE',
    'RESULT_PUBLISH',
    'APPLICATION_ARCHIVE',
    'ARCHIVE_VIEW',
  ],
  MANAGEMENT_OFFICER: [
    ...sharedAccountPermissions,
    ...sharedReportPermissions,
    'POLICY_VIEW',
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
    'NOTIFICATION_VIEW',
    'OFFICIAL_DOCUMENT_VIEW',
  ],
  SYSTEM_ADMINISTRATOR: [
    ...sharedAccountPermissions,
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
  ],
};

export const landingRoutes: Record<SystemRole, string> = {
  CITIZEN: '/citizen/dashboard',
  RECEPTION_OFFICER: '/reception/dashboard',
  APPRAISAL_OFFICER: '/appraisal/dashboard',
  HEAD_OF_DIVISION: '/division-head/dashboard',
  COMMUNE_LEADER: '/commune-leader/dashboard',
  RECORDS_CLERK: '/records/dashboard',
  MANAGEMENT_OFFICER: '/management/dashboard',
  SYSTEM_ADMINISTRATOR: '/administration/dashboard',
};

const isUser = (value: User | SystemRole): value is User => typeof value !== 'string';

export const hasPermission = (
  userOrRole: User | SystemRole | null | undefined,
  permission: Permission,
): boolean => {
  if (!userOrRole) return false;
  if (isUser(userOrRole) && userOrRole.status !== 'ACTIVE') return false;
  const role = isUser(userOrRole) ? userOrRole.role : userOrRole;
  const effectivePermissions =
    isUser(userOrRole) && userOrRole.permissions ? userOrRole.permissions : rolePermissions[role];
  return effectivePermissions.includes(permission);
};

export const queueStagesByRole: Record<SystemRole, readonly WorkflowStage[]> = {
  CITIZEN: [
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
  ],
  RECEPTION_OFFICER: ['INTAKE'],
  APPRAISAL_OFFICER: ['APPRAISAL'],
  HEAD_OF_DIVISION: ['HEAD_REVIEW', 'RETURNED_FOR_REREVIEW'],
  COMMUNE_LEADER: ['FINAL_APPROVAL', 'SIGNING'],
  RECORDS_CLERK: ['RECORDS_ISSUANCE', 'RESULT_PUBLICATION', 'ARCHIVED'],
  MANAGEMENT_OFFICER: ['RESULT_PUBLICATION', 'ARCHIVED'],
  SYSTEM_ADMINISTRATOR: [],
};

export const canAccessApplicationQueue = (
  userOrRole: User | SystemRole,
  application: Application,
): boolean => {
  const role = isUser(userOrRole) ? userOrRole.role : userOrRole;
  if (isUser(userOrRole) && userOrRole.status !== 'ACTIVE') return false;
  if (role === 'CITIZEN') {
    return isUser(userOrRole) && application.citizenUserId === userOrRole.id;
  }
  if (!queueStagesByRole[role].includes(application.workflowStage)) return false;
  if (application.currentHandlerRole && application.currentHandlerRole !== role) {
    return role === 'MANAGEMENT_OFFICER' && application.publicStatus === 'DECISION_ISSUED';
  }
  return true;
};

interface TransitionRule {
  role: SystemRole;
  permission: Permission;
  fromStages: readonly WorkflowStage[];
  publicStatuses?: readonly ApplicationPublicStatus[];
  nextStage: WorkflowStage | ((application: Application) => WorkflowStage);
  nextPublicStatus:
    ApplicationPublicStatus | ((application: Application) => ApplicationPublicStatus);
  nextHandlerRole: SystemRole | null | ((application: Application) => SystemRole | null);
  prerequisite?: (application: Application, now: Date) => string | undefined;
}

const activeSupplement = (application: Application) =>
  application.supplementRequests.find((request) => request.status === 'OPEN');

const requireReason = (application: Application): string | undefined =>
  application.rejectionReason?.trim() ? undefined : 'Vui lòng nhập lý do xử lý.';

export const transitionRules: Record<ApplicationTransitionAction, TransitionRule> = {
  SUBMIT_APPLICATION: {
    role: 'CITIZEN',
    permission: 'APPLICATION_CREATE',
    fromStages: ['DRAFT'],
    publicStatuses: ['DRAFT'],
    nextStage: 'INTAKE',
    nextPublicStatus: 'SUBMITTED',
    nextHandlerRole: 'RECEPTION_OFFICER',
    prerequisite: (application) => {
      if (!application.policyId || !application.address || !application.contactPhone) {
        return MESSAGES['MSG-04'];
      }
      if (application.documents.some((document) => document.required && !document.storageUrl)) {
        return MESSAGES['MSG-19'];
      }
      return undefined;
    },
  },
  CONFIRM_OCR: {
    role: 'RECEPTION_OFFICER',
    permission: 'OCR_VERIFY',
    fromStages: ['INTAKE'],
    nextStage: (application) => application.workflowStage,
    nextPublicStatus: (application) => application.publicStatus,
    nextHandlerRole: (application) => application.currentHandlerRole,
    prerequisite: (application) =>
      application.documents.some((document) => document.ocrStatus === 'COMPLETED')
        ? undefined
        : MESSAGES['MSG-32'],
  },
  CANCEL_INTAKE: {
    role: 'RECEPTION_OFFICER',
    permission: 'APPLICATION_INTAKE_CANCEL',
    fromStages: ['INTAKE'],
    nextStage: 'CANCELLED',
    nextPublicStatus: 'CANCELLED',
    nextHandlerRole: null,
    prerequisite: requireReason,
  },
  REQUEST_SUPPLEMENT_AT_INTAKE: {
    role: 'RECEPTION_OFFICER',
    permission: 'APPLICATION_REQUEST_SUPPLEMENT_AT_INTAKE',
    fromStages: ['INTAKE'],
    publicStatuses: ['SUBMITTED'],
    nextStage: 'INTAKE',
    nextPublicStatus: 'SUPPLEMENT_REQUIRED',
    nextHandlerRole: 'CITIZEN',
    prerequisite: (application) =>
      activeSupplement(application)
        ? undefined
        : 'Yêu cầu bổ sung phải có lý do, danh sách giấy tờ và thời hạn.',
  },
  REQUEST_SUPPLEMENT_AT_APPRAISAL: {
    role: 'APPRAISAL_OFFICER',
    permission: 'APPLICATION_REQUEST_SUPPLEMENT_AT_APPRAISAL',
    fromStages: ['APPRAISAL'],
    publicStatuses: ['UNDER_REVIEW'],
    nextStage: 'APPRAISAL',
    nextPublicStatus: 'SUPPLEMENT_REQUIRED',
    nextHandlerRole: 'CITIZEN',
    prerequisite: (application) =>
      activeSupplement(application)
        ? undefined
        : 'Yêu cầu bổ sung phải có lý do, danh sách giấy tờ và thời hạn.',
  },
  SUBMIT_SUPPLEMENT: {
    role: 'CITIZEN',
    permission: 'APPLICATION_SUPPLEMENT_OWN',
    fromStages: ['INTAKE', 'APPRAISAL'],
    publicStatuses: ['SUPPLEMENT_REQUIRED'],
    nextStage: (application) => application.workflowStage,
    nextPublicStatus: (application) =>
      application.workflowStage === 'INTAKE' ? 'SUBMITTED' : 'UNDER_REVIEW',
    nextHandlerRole: (application) =>
      application.workflowStage === 'INTAKE' ? 'RECEPTION_OFFICER' : 'APPRAISAL_OFFICER',
    prerequisite: (application, now) => {
      const request = activeSupplement(application);
      if (!request) return MESSAGES['MSG-02'];
      if (new Date(request.deadline).getTime() < now.getTime()) return MESSAGES['MSG-23'];
      return undefined;
    },
  },
  TRANSFER_TO_APPRAISAL: {
    role: 'RECEPTION_OFFICER',
    permission: 'APPLICATION_TRANSFER_TO_APPRAISAL',
    fromStages: ['INTAKE'],
    publicStatuses: ['SUBMITTED'],
    nextStage: 'APPRAISAL',
    nextPublicStatus: 'UNDER_REVIEW',
    nextHandlerRole: 'APPRAISAL_OFFICER',
    prerequisite: (application) =>
      application.documents.some(
        (document) =>
          document.required && !['VERIFIED', 'NOT_STARTED'].includes(document.ocrStatus),
      )
        ? MESSAGES['MSG-32']
        : undefined,
  },
  REJECT_AT_APPRAISAL: {
    role: 'APPRAISAL_OFFICER',
    permission: 'APPLICATION_REJECT_AT_APPRAISAL',
    fromStages: ['APPRAISAL'],
    nextStage: 'REJECTED',
    nextPublicStatus: 'REJECTED',
    nextHandlerRole: null,
    prerequisite: requireReason,
  },
  SUBMIT_TO_HEAD: {
    role: 'APPRAISAL_OFFICER',
    permission: 'APPLICATION_SUBMIT_TO_HEAD',
    fromStages: ['APPRAISAL'],
    publicStatuses: ['UNDER_REVIEW'],
    nextStage: 'HEAD_REVIEW',
    nextPublicStatus: 'UNDER_REVIEW',
    nextHandlerRole: 'HEAD_OF_DIVISION',
    prerequisite: (application) => {
      if (application.appraisalConclusion !== 'ELIGIBLE') return MESSAGES['MSG-36'];
      if (!application.calculation) return MESSAGES['MSG-38'];
      return undefined;
    },
  },
  REJECT_AS_HEAD: {
    role: 'HEAD_OF_DIVISION',
    permission: 'APPLICATION_REJECT_AS_HEAD',
    fromStages: ['HEAD_REVIEW', 'RETURNED_FOR_REREVIEW'],
    nextStage: 'REJECTED',
    nextPublicStatus: 'REJECTED',
    nextHandlerRole: null,
    prerequisite: requireReason,
  },
  SUBMIT_TO_COMMUNE_LEADER: {
    role: 'HEAD_OF_DIVISION',
    permission: 'APPLICATION_SUBMIT_TO_COMMUNE_LEADER',
    fromStages: ['HEAD_REVIEW', 'RETURNED_FOR_REREVIEW'],
    publicStatuses: ['UNDER_REVIEW'],
    nextStage: 'FINAL_APPROVAL',
    nextPublicStatus: 'UNDER_REVIEW',
    nextHandlerRole: 'COMMUNE_LEADER',
    prerequisite: (application) =>
      application.headOpinion?.trim()
        ? undefined
        : 'Vui lòng nhập ý kiến rà soát của Trưởng phòng.',
  },
  REJECT_AS_FINAL: {
    role: 'COMMUNE_LEADER',
    permission: 'APPLICATION_REJECT_AS_FINAL',
    fromStages: ['FINAL_APPROVAL'],
    nextStage: 'REJECTED',
    nextPublicStatus: 'REJECTED',
    nextHandlerRole: null,
    prerequisite: requireReason,
  },
  RETURN_FOR_REREVIEW: {
    role: 'COMMUNE_LEADER',
    permission: 'APPLICATION_RETURN_FOR_REREVIEW',
    fromStages: ['FINAL_APPROVAL'],
    nextStage: 'HEAD_REVIEW',
    nextPublicStatus: 'UNDER_REVIEW',
    nextHandlerRole: 'HEAD_OF_DIVISION',
    prerequisite: requireReason,
  },
  FINAL_APPROVE: {
    role: 'COMMUNE_LEADER',
    permission: 'APPLICATION_FINAL_APPROVE',
    fromStages: ['FINAL_APPROVAL'],
    publicStatuses: ['UNDER_REVIEW'],
    nextStage: 'SIGNING',
    nextPublicStatus: 'APPROVED',
    nextHandlerRole: 'COMMUNE_LEADER',
    prerequisite: (application) =>
      application.headOpinion?.trim() && application.appraisalConclusion === 'ELIGIBLE'
        ? undefined
        : MESSAGES['MSG-19'],
  },
  BEGIN_SIGNING: {
    role: 'COMMUNE_LEADER',
    permission: 'DECISION_DIGITALLY_SIGN',
    fromStages: ['SIGNING'],
    publicStatuses: ['APPROVED'],
    nextStage: 'SIGNING',
    nextPublicStatus: 'APPROVED',
    nextHandlerRole: 'COMMUNE_LEADER',
  },
  SIGN_DECISION: {
    role: 'COMMUNE_LEADER',
    permission: 'DECISION_DIGITALLY_SIGN',
    fromStages: ['SIGNING'],
    publicStatuses: ['APPROVED'],
    nextStage: 'RECORDS_ISSUANCE',
    nextPublicStatus: 'APPROVED',
    nextHandlerRole: 'RECORDS_CLERK',
  },
  ISSUE_DECISION: {
    role: 'RECORDS_CLERK',
    permission: 'DECISION_ISSUE',
    fromStages: ['RECORDS_ISSUANCE'],
    publicStatuses: ['APPROVED'],
    nextStage: 'RESULT_PUBLICATION',
    nextPublicStatus: 'DECISION_ISSUED',
    nextHandlerRole: 'RECORDS_CLERK',
    prerequisite: (application) =>
      application.decisionDocumentId
        ? undefined
        : 'Quyết định đã ký là bắt buộc trước khi ban hành.',
  },
  PUBLISH_RESULT: {
    role: 'RECORDS_CLERK',
    permission: 'RESULT_PUBLISH',
    fromStages: ['RESULT_PUBLICATION'],
    publicStatuses: ['DECISION_ISSUED'],
    nextStage: 'RESULT_PUBLICATION',
    nextPublicStatus: 'DECISION_ISSUED',
    nextHandlerRole: 'RECORDS_CLERK',
    prerequisite: (application) =>
      application.resultPublishedAt ? 'Kết quả hồ sơ đã được công bố.' : undefined,
  },
  ARCHIVE_APPLICATION: {
    role: 'RECORDS_CLERK',
    permission: 'APPLICATION_ARCHIVE',
    fromStages: ['RESULT_PUBLICATION'],
    publicStatuses: ['DECISION_ISSUED'],
    nextStage: 'ARCHIVED',
    nextPublicStatus: 'ARCHIVED',
    nextHandlerRole: null,
    prerequisite: (application) =>
      application.resultPublishedAt ? undefined : 'Phải công bố kết quả trước khi lưu trữ hồ sơ.',
  },
};

const resolve = <T>(value: T | ((application: Application) => T), application: Application): T =>
  typeof value === 'function' ? (value as (application: Application) => T)(application) : value;

export const validateApplicationTransition = (
  application: Application,
  action: ApplicationTransitionAction,
  userOrRole: User | SystemRole,
  now = new Date(),
): TransitionResult => {
  const rule = transitionRules[action];
  const role = isUser(userOrRole) ? userOrRole.role : userOrRole;
  if (role !== rule.role || !hasPermission(userOrRole, rule.permission)) {
    return { allowed: false, action, reason: MESSAGES['MSG-03'] };
  }
  if (role === 'CITIZEN' && isUser(userOrRole) && application.citizenUserId !== userOrRole.id) {
    return { allowed: false, action, reason: MESSAGES['MSG-03'] };
  }
  if (!rule.fromStages.includes(application.workflowStage)) {
    return { allowed: false, action, reason: MESSAGES['MSG-02'] };
  }
  if (rule.publicStatuses && !rule.publicStatuses.includes(application.publicStatus)) {
    return { allowed: false, action, reason: MESSAGES['MSG-02'] };
  }
  const prerequisiteError = rule.prerequisite?.(application, now);
  if (prerequisiteError) return { allowed: false, action, reason: prerequisiteError };

  return {
    allowed: true,
    action,
    nextStage: resolve(rule.nextStage, application),
    nextPublicStatus: resolve(rule.nextPublicStatus, application),
    nextHandlerRole: resolve(rule.nextHandlerRole, application),
  };
};

export const canPerformApplicationTransition = (
  application: Application,
  action: ApplicationTransitionAction,
  userOrRole: User | SystemRole,
  now?: Date,
): boolean => validateApplicationTransition(application, action, userOrRole, now).allowed;
