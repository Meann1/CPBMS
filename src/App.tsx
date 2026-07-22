import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './app/router/RouteGuards';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage, RegisterPage, ForgotPasswordPage } from './features/auth/AuthPages';
import { ChangePasswordPage, ProfilePage } from './features/auth/AccountPages';
import { PublicHomePage } from './features/public/PublicHomePage';
import { ForbiddenPage, NotFoundPage, UnauthorizedPage } from './features/system/ErrorPages';
import { PageLoading } from './shared/components/AsyncStates';
import type { Permission, SystemRole } from './shared/types/domain';

function lazyNamed(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
): LazyExoticComponent<ComponentType> {
  return lazy(async () => {
    const module = await loader();
    return { default: module[exportName] as ComponentType };
  });
}

const citizen = () => import('./features/citizen');
const reception = () => import('./features/reception');
const appraisal = () => import('./features/appraisal');
const divisionHead = () => import('./features/division-head');
const communeLeader = () => import('./features/commune-leader');
const records = () => import('./features/records');
const management = () => import('./features/management');
const reports = () => import('./features/reports');
const administration = () => import('./features/administration');

const CitizenDashboardPage = lazyNamed(citizen, 'CitizenDashboardPage');
const PolicyListPage = lazyNamed(citizen, 'PolicyListPage');
const PolicyDetailPage = lazyNamed(citizen, 'PolicyDetailPage');
const EligibilityPage = lazyNamed(citizen, 'EligibilityPage');
const MyApplicationsPage = lazyNamed(citizen, 'MyApplicationsPage');
const ApplicationSubmissionPage = lazyNamed(citizen, 'ApplicationSubmissionPage');
const CitizenApplicationDetailPage = lazyNamed(citizen, 'CitizenApplicationDetailPage');
const SupplementPage = lazyNamed(citizen, 'SupplementPage');
const NotificationsPage = lazyNamed(citizen, 'NotificationsPage');
const ChatbotPage = lazyNamed(citizen, 'ChatbotPage');
const SupportPage = lazyNamed(citizen, 'SupportPage');
const FeedbackPage = lazyNamed(citizen, 'FeedbackPage');

const ReceptionDashboardPage = lazyNamed(reception, 'ReceptionDashboardPage');
const IntakeListPage = lazyNamed(reception, 'IntakeListPage');
const IntakeCreatePage = lazyNamed(reception, 'IntakeCreatePage');
const IntakeDetailPage = lazyNamed(reception, 'IntakeDetailPage');
const DocumentsPage = lazyNamed(reception, 'DocumentsPage');
const OcrPage = lazyNamed(reception, 'OcrPage');
const ReceiptPage = lazyNamed(reception, 'ReceiptPage');

const AppraisalDashboardPage = lazyNamed(appraisal, 'AppraisalDashboardPage');
const AppraisalQueuePage = lazyNamed(appraisal, 'AppraisalQueuePage');
const AppraisalDetailPage = lazyNamed(appraisal, 'AppraisalDetailPage');
const AppraisalHistoryPage = lazyNamed(appraisal, 'AppraisalHistoryPage');

const HeadDashboardPage = lazyNamed(divisionHead, 'HeadDashboardPage');
const HeadQueuePage = lazyNamed(divisionHead, 'HeadQueuePage');
const HeadReviewPage = lazyNamed(divisionHead, 'HeadReviewPage');
const PolicyAdminListPage = lazyNamed(divisionHead, 'PolicyAdminListPage');
const PolicyFormPage = lazyNamed(divisionHead, 'PolicyFormPage');
const BenefitRulesPage = lazyNamed(divisionHead, 'BenefitRulesPage');

const LeaderDashboardPage = lazyNamed(communeLeader, 'LeaderDashboardPage');
const LeaderQueuePage = lazyNamed(communeLeader, 'LeaderQueuePage');
const FinalReviewPage = lazyNamed(communeLeader, 'FinalReviewPage');
const SignDecisionPage = lazyNamed(communeLeader, 'SignDecisionPage');
const DecisionPreviewPage = lazyNamed(communeLeader, 'DecisionPreviewPage');

const RecordsDashboardPage = lazyNamed(records, 'RecordsDashboardPage');
const DecisionsPage = lazyNamed(records, 'DecisionsPage');
const DecisionIssuePage = lazyNamed(records, 'DecisionIssuePage');
const OfficialDocumentsPage = lazyNamed(records, 'OfficialDocumentsPage');
const ArchivePage = lazyNamed(records, 'ArchivePage');

const ManagementDashboardPage = lazyNamed(management, 'ManagementDashboardPage');
const BeneficiariesPage = lazyNamed(management, 'BeneficiariesPage');
const BeneficiaryDetailPage = lazyNamed(management, 'BeneficiaryDetailPage');
const DigitizationPage = lazyNamed(management, 'DigitizationPage');
const SponsorsPage = lazyNamed(management, 'SponsorsPage');
const SponsorDetailPage = lazyNamed(management, 'SponsorDetailPage');
const FundingPage = lazyNamed(management, 'FundingPage');
const AllocationsPage = lazyNamed(management, 'AllocationsPage');
const ItemsPage = lazyNamed(management, 'ItemsPage');
const ReceiptsPage = lazyNamed(management, 'ReceiptsPage');
const InventoryPage = lazyNamed(management, 'InventoryPage');
const AllocationPlansPage = lazyNamed(management, 'AllocationPlansPage');
const DistributionsPage = lazyNamed(management, 'DistributionsPage');
const DistributionHistoryPage = lazyNamed(management, 'DistributionHistoryPage');
const OfficialDocumentsDirectoryPage = lazyNamed(management, 'OfficialDocumentsDirectoryPage');

const ReportsPage = lazyNamed(reports, 'ReportsPage');
const ReportCreatePage = lazyNamed(reports, 'ReportCreatePage');
const ReportDetailPage = lazyNamed(reports, 'ReportDetailPage');

const AdminDashboardPage = lazyNamed(administration, 'AdminDashboardPage');
const UsersPage = lazyNamed(administration, 'UsersPage');
const UserDetailPage = lazyNamed(administration, 'UserDetailPage');
const RolesPage = lazyNamed(administration, 'RolesPage');
const PermissionsPage = lazyNamed(administration, 'PermissionsPage');
const WorkflowsPage = lazyNamed(administration, 'WorkflowsPage');
const SystemConfigurationPage = lazyNamed(administration, 'SystemConfigurationPage');
const IntegrationsPage = lazyNamed(administration, 'IntegrationsPage');
const AuditLogsPage = lazyNamed(administration, 'AuditLogsPage');
const AuditLogDetailPage = lazyNamed(administration, 'AuditLogDetailPage');
const BackupsPage = lazyNamed(administration, 'BackupsPage');
const BackupHistoryPage = lazyNamed(administration, 'BackupHistoryPage');
const RestorePage = lazyNamed(administration, 'RestorePage');

function Guarded({
  role,
  permission,
  children,
}: {
  role: SystemRole;
  permission: Permission;
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute roles={[role]} permission={permission}>
      {children}
    </ProtectedRoute>
  );
}

function reportRouteElements(role: SystemRole, base: string) {
  return (
    <>
      <Route
        path={base}
        element={
          <Guarded role={role} permission="REPORT_VIEW">
            <ReportsPage />
          </Guarded>
        }
      />
      <Route
        path={`${base}/new`}
        element={
          <Guarded role={role} permission="REPORT_CREATE">
            <ReportCreatePage />
          </Guarded>
        }
      />
      <Route
        path={`${base}/:reportId`}
        element={
          <Guarded role={role} permission="REPORT_VIEW">
            <ReportDetailPage />
          </Guarded>
        }
      />
    </>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<PublicHomePage />} />
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="/auth/register" element={<RegisterPage />} />
        <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/account/profile"
            element={
              <ProtectedRoute permission="PROFILE_VIEW">
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/change-password"
            element={
              <ProtectedRoute permission="PASSWORD_CHANGE">
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/citizen/dashboard"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_VIEW_OWN">
                <CitizenDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/policies"
            element={
              <Guarded role="CITIZEN" permission="POLICY_VIEW">
                <PolicyListPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/policies/:policyId"
            element={
              <Guarded role="CITIZEN" permission="POLICY_VIEW">
                <PolicyDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/eligibility"
            element={
              <Guarded role="CITIZEN" permission="ELIGIBILITY_CHECK">
                <EligibilityPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/applications"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_VIEW_OWN">
                <MyApplicationsPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/applications/new"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_CREATE">
                <ApplicationSubmissionPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/applications/:id/edit"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_UPDATE_OWN_DRAFT">
                <ApplicationSubmissionPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/applications/:id"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_VIEW_OWN">
                <CitizenApplicationDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/applications/:id/supplement"
            element={
              <Guarded role="CITIZEN" permission="APPLICATION_SUPPLEMENT_OWN">
                <SupplementPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/notifications"
            element={
              <Guarded role="CITIZEN" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/chatbot"
            element={
              <Guarded role="CITIZEN" permission="CHATBOT_USE">
                <ChatbotPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/support"
            element={
              <Guarded role="CITIZEN" permission="SUPPORT_REQUEST_CREATE">
                <SupportPage />
              </Guarded>
            }
          />
          <Route
            path="/citizen/feedback"
            element={
              <Guarded role="CITIZEN" permission="FEEDBACK_CREATE">
                <FeedbackPage />
              </Guarded>
            }
          />

          <Route
            path="/reception/dashboard"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="APPLICATION_INTAKE_VIEW">
                <ReceptionDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="APPLICATION_INTAKE_VIEW">
                <IntakeListPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes/new"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="APPLICATION_INTAKE_CREATE">
                <IntakeCreatePage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes/:applicationId"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="APPLICATION_INTAKE_VIEW">
                <IntakeDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes/:applicationId/documents"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="DOCUMENT_MANAGE">
                <DocumentsPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes/:applicationId/ocr"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="DOCUMENT_OCR">
                <OcrPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/intakes/:applicationId/receipt"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="RECEIPT_EXPORT">
                <ReceiptPage />
              </Guarded>
            }
          />
          <Route
            path="/reception/notifications"
            element={
              <Guarded role="RECEPTION_OFFICER" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          {reportRouteElements('RECEPTION_OFFICER', '/reception/reports')}

          <Route
            path="/appraisal/dashboard"
            element={
              <Guarded role="APPRAISAL_OFFICER" permission="APPLICATION_APPRAISE">
                <AppraisalDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/appraisal/queue"
            element={
              <Guarded role="APPRAISAL_OFFICER" permission="APPLICATION_APPRAISE">
                <AppraisalQueuePage />
              </Guarded>
            }
          />
          <Route
            path="/appraisal/applications/:applicationId"
            element={
              <Guarded role="APPRAISAL_OFFICER" permission="APPLICATION_APPRAISE">
                <AppraisalDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/appraisal/history"
            element={
              <Guarded role="APPRAISAL_OFFICER" permission="APPRAISAL_HISTORY_VIEW">
                <AppraisalHistoryPage />
              </Guarded>
            }
          />
          <Route
            path="/appraisal/notifications"
            element={
              <Guarded role="APPRAISAL_OFFICER" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          {reportRouteElements('APPRAISAL_OFFICER', '/appraisal/reports')}

          <Route
            path="/division-head/dashboard"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="APPLICATION_REVIEW_AS_HEAD">
                <HeadDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/queue"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="APPLICATION_REVIEW_AS_HEAD">
                <HeadQueuePage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/applications/:applicationId"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="APPLICATION_REVIEW_AS_HEAD">
                <HeadReviewPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/policies"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="POLICY_VIEW">
                <PolicyAdminListPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/policies/new"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="POLICY_CREATE">
                <PolicyFormPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/policies/:policyId"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="POLICY_UPDATE">
                <PolicyFormPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/benefit-rules"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="BENEFIT_RULE_CONFIGURE">
                <BenefitRulesPage />
              </Guarded>
            }
          />
          <Route
            path="/division-head/notifications"
            element={
              <Guarded role="HEAD_OF_DIVISION" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          {reportRouteElements('HEAD_OF_DIVISION', '/division-head/reports')}

          <Route
            path="/commune-leader/dashboard"
            element={
              <Guarded role="COMMUNE_LEADER" permission="APPLICATION_FINAL_REVIEW">
                <LeaderDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/commune-leader/queue"
            element={
              <Guarded role="COMMUNE_LEADER" permission="APPLICATION_FINAL_REVIEW">
                <LeaderQueuePage />
              </Guarded>
            }
          />
          <Route
            path="/commune-leader/applications/:applicationId"
            element={
              <Guarded role="COMMUNE_LEADER" permission="APPLICATION_FINAL_REVIEW">
                <FinalReviewPage />
              </Guarded>
            }
          />
          <Route
            path="/commune-leader/decisions/:applicationId/sign"
            element={
              <Guarded role="COMMUNE_LEADER" permission="DECISION_DIGITALLY_SIGN">
                <SignDecisionPage />
              </Guarded>
            }
          />
          <Route
            path="/commune-leader/decisions/:applicationId/preview"
            element={
              <Guarded role="COMMUNE_LEADER" permission="OFFICIAL_DOCUMENT_VIEW">
                <DecisionPreviewPage />
              </Guarded>
            }
          />
          <Route
            path="/commune-leader/notifications"
            element={
              <Guarded role="COMMUNE_LEADER" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          {reportRouteElements('COMMUNE_LEADER', '/commune-leader/reports')}

          <Route
            path="/records/dashboard"
            element={
              <Guarded role="RECORDS_CLERK" permission="OFFICIAL_DOCUMENT_VIEW">
                <RecordsDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/records/decisions"
            element={
              <Guarded role="RECORDS_CLERK" permission="DECISION_ISSUE">
                <DecisionsPage />
              </Guarded>
            }
          />
          <Route
            path="/records/decisions/:applicationId"
            element={
              <Guarded role="RECORDS_CLERK" permission="OFFICIAL_DOCUMENT_CREATE">
                <DecisionIssuePage />
              </Guarded>
            }
          />
          <Route
            path="/records/official-documents"
            element={
              <Guarded role="RECORDS_CLERK" permission="OFFICIAL_DOCUMENT_VIEW">
                <OfficialDocumentsPage />
              </Guarded>
            }
          />
          <Route
            path="/records/archive"
            element={
              <Guarded role="RECORDS_CLERK" permission="ARCHIVE_VIEW">
                <ArchivePage />
              </Guarded>
            }
          />

          <Route
            path="/management/dashboard"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="BENEFICIARY_VIEW">
                <ManagementDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/management/beneficiaries"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="BENEFICIARY_VIEW">
                <BeneficiariesPage />
              </Guarded>
            }
          />
          <Route
            path="/management/beneficiaries/:beneficiaryId"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="BENEFICIARY_VIEW">
                <BeneficiaryDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/management/digitization"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="BENEFICIARY_DIGITIZE">
                <DigitizationPage />
              </Guarded>
            }
          />
          <Route
            path="/management/official-documents"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="OFFICIAL_DOCUMENT_VIEW">
                <OfficialDocumentsDirectoryPage />
              </Guarded>
            }
          />
          <Route
            path="/management/sponsors"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="SPONSOR_VIEW">
                <SponsorsPage />
              </Guarded>
            }
          />
          <Route
            path="/management/sponsors/:sponsorId"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="SPONSOR_VIEW">
                <SponsorDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/management/funding"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="FUNDING_VIEW">
                <FundingPage />
              </Guarded>
            }
          />
          <Route
            path="/management/allocations"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="FUNDING_ALLOCATE">
                <AllocationsPage />
              </Guarded>
            }
          />
          <Route
            path="/management/items"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="SUPPORT_ITEM_VIEW">
                <ItemsPage />
              </Guarded>
            }
          />
          <Route
            path="/management/receipts"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="INBOUND_RECEIPT_CREATE">
                <ReceiptsPage />
              </Guarded>
            }
          />
          <Route
            path="/management/inventory"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="INVENTORY_VIEW">
                <InventoryPage />
              </Guarded>
            }
          />
          <Route
            path="/management/allocation-plans"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="ITEM_ALLOCATION_PLAN_CREATE">
                <AllocationPlansPage />
              </Guarded>
            }
          />
          <Route
            path="/management/distributions"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="ITEM_DISTRIBUTE">
                <DistributionsPage />
              </Guarded>
            }
          />
          <Route
            path="/management/distribution-history"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="DISTRIBUTION_HISTORY_VIEW">
                <DistributionHistoryPage />
              </Guarded>
            }
          />
          <Route
            path="/management/notifications"
            element={
              <Guarded role="MANAGEMENT_OFFICER" permission="NOTIFICATION_VIEW">
                <NotificationsPage />
              </Guarded>
            }
          />
          {reportRouteElements('MANAGEMENT_OFFICER', '/management/reports')}

          <Route
            path="/administration/dashboard"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="SYSTEM_MONITOR_VIEW">
                <AdminDashboardPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/users"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="USER_VIEW">
                <UsersPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/users/:userId"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="USER_VIEW">
                <UserDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/roles"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="ROLE_MANAGE">
                <RolesPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/permissions"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="PERMISSION_MANAGE">
                <PermissionsPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/workflows"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="WORKFLOW_MANAGE">
                <WorkflowsPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/configuration"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="SYSTEM_CONFIGURE">
                <SystemConfigurationPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/integrations"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="INTEGRATION_CONFIGURE">
                <IntegrationsPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/audit-logs"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="AUDIT_LOG_VIEW">
                <AuditLogsPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/audit-logs/:auditId"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="AUDIT_LOG_VIEW">
                <AuditLogDetailPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/backups"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="BACKUP_MANAGE">
                <BackupsPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/backup-history"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="BACKUP_MANAGE">
                <BackupHistoryPage />
              </Guarded>
            }
          />
          <Route
            path="/administration/restore"
            element={
              <Guarded role="SYSTEM_ADMINISTRATOR" permission="RESTORE_MANAGE">
                <RestorePage />
              </Guarded>
            }
          />
        </Route>
        <Route path="/401" element={<UnauthorizedPage />} />
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<NotFoundPage />} />
        <Route path="/home" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
