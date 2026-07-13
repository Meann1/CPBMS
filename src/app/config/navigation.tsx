import {
  AppstoreOutlined,
  AuditOutlined,
  BankOutlined,
  BellOutlined,
  BookOutlined,
  CheckSquareOutlined,
  CloudUploadOutlined,
  DatabaseOutlined,
  FileDoneOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  FormOutlined,
  FundOutlined,
  InboxOutlined,
  LockOutlined,
  MessageOutlined,
  NotificationOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  SignatureOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import type { Permission, SystemRole, User } from '../../shared/types/domain';
import { hasPermission } from '../../shared/permissions/authorization';

export type NavigationItem = {
  key: string;
  label: string;
  icon?: ReactNode;
  permission?: Permission;
  children?: NavigationItem[];
};

const navigationByRole: Record<SystemRole, NavigationItem[]> = {
  CITIZEN: [
    {
      key: '/citizen/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'APPLICATION_VIEW_OWN',
    },
    {
      key: 'citizen-policy',
      label: 'Chính sách',
      icon: <BookOutlined />,
      children: [
        { key: '/citizen/policies', label: 'Tra cứu chính sách', permission: 'POLICY_VIEW' },
        {
          key: '/citizen/eligibility',
          label: 'Kiểm tra điều kiện',
          permission: 'ELIGIBILITY_CHECK',
        },
      ],
    },
    {
      key: 'citizen-application',
      label: 'Hồ sơ',
      icon: <FileTextOutlined />,
      children: [
        {
          key: '/citizen/applications',
          label: 'Hồ sơ của tôi',
          permission: 'APPLICATION_VIEW_OWN',
        },
        { key: '/citizen/applications/new', label: 'Nộp hồ sơ', permission: 'APPLICATION_CREATE' },
      ],
    },
    {
      key: '/citizen/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
    {
      key: '/citizen/chatbot',
      label: 'Trợ lý chính sách',
      icon: <RobotOutlined />,
      permission: 'CHATBOT_USE',
    },
    {
      key: '/citizen/support',
      label: 'Yêu cầu hỗ trợ',
      icon: <MessageOutlined />,
      permission: 'SUPPORT_REQUEST_CREATE',
    },
    {
      key: '/citizen/feedback',
      label: 'Phản ánh, kiến nghị',
      icon: <NotificationOutlined />,
      permission: 'FEEDBACK_CREATE',
    },
  ],
  RECEPTION_OFFICER: [
    {
      key: '/reception/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'APPLICATION_INTAKE_VIEW',
    },
    {
      key: '/reception/intakes',
      label: 'Hồ sơ tiếp nhận',
      icon: <InboxOutlined />,
      permission: 'APPLICATION_INTAKE_VIEW',
    },
    {
      key: '/reception/intakes/new',
      label: 'Tạo hồ sơ tiếp nhận',
      icon: <FormOutlined />,
      permission: 'APPLICATION_INTAKE_CREATE',
    },
    {
      key: '/reception/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
    {
      key: '/reception/reports',
      label: 'Báo cáo nghiệp vụ',
      icon: <FundOutlined />,
      permission: 'REPORT_VIEW',
    },
  ],
  APPRAISAL_OFFICER: [
    {
      key: '/appraisal/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'APPLICATION_APPRAISE',
    },
    {
      key: '/appraisal/queue',
      label: 'Hồ sơ chờ thẩm định',
      icon: <FileSearchOutlined />,
      permission: 'APPLICATION_APPRAISE',
    },
    {
      key: '/appraisal/history',
      label: 'Lịch sử thẩm định',
      icon: <AuditOutlined />,
      permission: 'APPRAISAL_HISTORY_VIEW',
    },
    {
      key: '/appraisal/reports',
      label: 'Báo cáo',
      icon: <FundOutlined />,
      permission: 'REPORT_VIEW',
    },
    {
      key: '/appraisal/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
  ],
  HEAD_OF_DIVISION: [
    {
      key: '/division-head/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'APPLICATION_REVIEW_AS_HEAD',
    },
    {
      key: '/division-head/queue',
      label: 'Hồ sơ chờ duyệt',
      icon: <CheckSquareOutlined />,
      permission: 'APPLICATION_REVIEW_AS_HEAD',
    },
    {
      key: 'policy-admin',
      label: 'Chính sách & quy tắc',
      icon: <BookOutlined />,
      children: [
        { key: '/division-head/policies', label: 'Danh mục chính sách', permission: 'POLICY_VIEW' },
        {
          key: '/division-head/policies/new',
          label: 'Tạo chính sách',
          permission: 'POLICY_CREATE',
        },
        {
          key: '/division-head/benefit-rules',
          label: 'Quy tắc hưởng',
          permission: 'BENEFIT_RULE_CONFIGURE',
        },
      ],
    },
    {
      key: '/division-head/reports',
      label: 'Báo cáo',
      icon: <FundOutlined />,
      permission: 'REPORT_VIEW',
    },
    {
      key: '/division-head/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
  ],
  COMMUNE_LEADER: [
    {
      key: '/commune-leader/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'APPLICATION_FINAL_REVIEW',
    },
    {
      key: '/commune-leader/queue',
      label: 'Phê duyệt cuối',
      icon: <SafetyCertificateOutlined />,
      permission: 'APPLICATION_FINAL_REVIEW',
    },
    {
      key: '/commune-leader/reports',
      label: 'Báo cáo điều hành',
      icon: <FundOutlined />,
      permission: 'REPORT_VIEW',
    },
    {
      key: '/commune-leader/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
  ],
  RECORDS_CLERK: [
    {
      key: '/records/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'OFFICIAL_DOCUMENT_VIEW',
    },
    {
      key: '/records/decisions',
      label: 'Quyết định chờ ban hành',
      icon: <SignatureOutlined />,
      permission: 'DECISION_ISSUE',
    },
    {
      key: '/records/official-documents',
      label: 'Văn bản chính thức',
      icon: <FileDoneOutlined />,
      permission: 'OFFICIAL_DOCUMENT_VIEW',
    },
    {
      key: '/records/archive',
      label: 'Lưu trữ hồ sơ',
      icon: <DatabaseOutlined />,
      permission: 'ARCHIVE_VIEW',
    },
  ],
  MANAGEMENT_OFFICER: [
    {
      key: '/management/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'BENEFICIARY_VIEW',
    },
    {
      key: '/management/beneficiaries',
      label: 'Đối tượng hưởng',
      icon: <TeamOutlined />,
      permission: 'BENEFICIARY_VIEW',
    },
    {
      key: '/management/digitization',
      label: 'Số hóa hồ sơ giấy',
      icon: <CloudUploadOutlined />,
      permission: 'BENEFICIARY_DIGITIZE',
    },
    {
      key: '/management/official-documents',
      label: 'Văn bản chính thức',
      icon: <FileDoneOutlined />,
      permission: 'OFFICIAL_DOCUMENT_VIEW',
    },
    {
      key: 'resources',
      label: 'Nguồn lực hỗ trợ',
      icon: <BankOutlined />,
      children: [
        { key: '/management/sponsors', label: 'Nhà tài trợ', permission: 'SPONSOR_VIEW' },
        { key: '/management/funding', label: 'Nguồn kinh phí', permission: 'FUNDING_VIEW' },
        {
          key: '/management/allocations',
          label: 'Phân bổ kinh phí',
          permission: 'FUNDING_ALLOCATE',
        },
      ],
    },
    {
      key: 'inventory',
      label: 'Kho & cấp phát',
      icon: <DatabaseOutlined />,
      children: [
        { key: '/management/items', label: 'Vật phẩm hỗ trợ', permission: 'SUPPORT_ITEM_VIEW' },
        {
          key: '/management/receipts',
          label: 'Phiếu nhập kho',
          permission: 'INBOUND_RECEIPT_CREATE',
        },
        { key: '/management/inventory', label: 'Tồn kho', permission: 'INVENTORY_VIEW' },
        {
          key: '/management/allocation-plans',
          label: 'Kế hoạch phân bổ',
          permission: 'ITEM_ALLOCATION_PLAN_CREATE',
        },
        {
          key: '/management/distributions',
          label: 'Cấp phát vật phẩm',
          permission: 'ITEM_DISTRIBUTE',
        },
        {
          key: '/management/distribution-history',
          label: 'Lịch sử cấp phát',
          permission: 'DISTRIBUTION_HISTORY_VIEW',
        },
      ],
    },
    {
      key: '/management/reports',
      label: 'Báo cáo & thống kê',
      icon: <FundOutlined />,
      permission: 'REPORT_VIEW',
    },
    {
      key: '/management/notifications',
      label: 'Thông báo',
      icon: <BellOutlined />,
      permission: 'NOTIFICATION_VIEW',
    },
  ],
  SYSTEM_ADMINISTRATOR: [
    {
      key: '/administration/dashboard',
      label: 'Tổng quan',
      icon: <AppstoreOutlined />,
      permission: 'SYSTEM_MONITOR_VIEW',
    },
    {
      key: 'access',
      label: 'Người dùng & truy cập',
      icon: <TeamOutlined />,
      children: [
        { key: '/administration/users', label: 'Người dùng', permission: 'USER_VIEW' },
        { key: '/administration/roles', label: 'Vai trò', permission: 'ROLE_MANAGE' },
        {
          key: '/administration/permissions',
          label: 'Phân quyền',
          permission: 'PERMISSION_MANAGE',
        },
      ],
    },
    {
      key: 'system',
      label: 'Cấu hình hệ thống',
      icon: <SettingOutlined />,
      children: [
        { key: '/administration/workflows', label: 'Quy trình', permission: 'WORKFLOW_MANAGE' },
        {
          key: '/administration/configuration',
          label: 'Cấu hình chung',
          permission: 'SYSTEM_CONFIGURE',
        },
        {
          key: '/administration/integrations',
          label: 'Email / SMS / OCR',
          permission: 'INTEGRATION_CONFIGURE',
        },
      ],
    },
    {
      key: '/administration/audit-logs',
      label: 'Nhật ký hệ thống',
      icon: <AuditOutlined />,
      permission: 'AUDIT_LOG_VIEW',
    },
    {
      key: '/administration/backups',
      label: 'Sao lưu',
      icon: <DatabaseOutlined />,
      permission: 'BACKUP_MANAGE',
    },
    {
      key: '/administration/restore',
      label: 'Khôi phục',
      icon: <LockOutlined />,
      permission: 'RESTORE_MANAGE',
    },
  ],
};

export function getNavigation(user: User): NavigationItem[] {
  const filter = (items: NavigationItem[]): NavigationItem[] =>
    items
      .filter((item) => !item.permission || hasPermission(user, item.permission))
      .map((item) => ({ ...item, children: item.children ? filter(item.children) : undefined }))
      .filter((item) => !item.children || item.children.length > 0);
  return filter(navigationByRole[user.role]);
}

export function flattenNavigation(items: NavigationItem[]): NavigationItem[] {
  return items.flatMap((item) => [
    item,
    ...(item.children ? flattenNavigation(item.children) : []),
  ]);
}
