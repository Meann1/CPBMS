import type { Permission, SystemRole, UserStatus } from '../../shared/types/domain';

export const roleLabels: Record<SystemRole, string> = {
  CITIZEN: 'Công dân',
  RECEPTION_OFFICER: 'Cán bộ tiếp nhận',
  APPRAISAL_OFFICER: 'Cán bộ thẩm định',
  HEAD_OF_DIVISION: 'Trưởng phòng',
  COMMUNE_LEADER: 'Lãnh đạo xã',
  RECORDS_CLERK: 'Cán bộ văn thư',
  MANAGEMENT_OFFICER: 'Cán bộ quản lý',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
};

export const userStatusLabels: Record<UserStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  LOCKED: 'Đã khóa',
  PENDING_VERIFICATION: 'Chờ xác minh',
};

export const permissionGroupLabels: Record<string, string> = {
  PROFILE: 'Tài khoản cá nhân',
  PASSWORD: 'Tài khoản cá nhân',
  POLICY: 'Chính sách',
  BENEFIT: 'Chính sách và quyền lợi',
  ELIGIBILITY: 'Điều kiện hưởng',
  APPLICATION: 'Hồ sơ',
  DOCUMENT: 'Tài liệu',
  OCR: 'Tài liệu',
  RECEIPT: 'Tiếp nhận',
  DECISION: 'Quyết định',
  RESULT: 'Quyết định',
  OFFICIAL: 'Văn bản chính thức',
  ARCHIVE: 'Lưu trữ',
  BENEFICIARY: 'Đối tượng hưởng',
  SPONSOR: 'Nhà tài trợ',
  FUNDING: 'Kinh phí',
  SUPPORT: 'Vật phẩm và hỗ trợ',
  INVENTORY: 'Kho',
  INBOUND: 'Kho',
  ITEM: 'Cấp phát',
  DISTRIBUTION: 'Cấp phát',
  REPORT: 'Báo cáo',
  NOTIFICATION: 'Thông báo',
  CHATBOT: 'Trợ lý chính sách',
  FEEDBACK: 'Phản ánh',
  SYSTEM: 'Quản trị hệ thống',
  USER: 'Người dùng',
  ROLE: 'Vai trò',
  PERMISSION: 'Phân quyền',
  WORKFLOW: 'Quy trình',
  INTEGRATION: 'Tích hợp',
  AUDIT: 'Nhật ký',
  BACKUP: 'Sao lưu',
  RESTORE: 'Khôi phục',
};

const permissionVerbLabels: Record<string, string> = {
  VIEW: 'Xem',
  CREATE: 'Tạo',
  UPDATE: 'Cập nhật',
  MANAGE: 'Quản lý',
  CONFIGURE: 'Cấu hình',
  DEACTIVATE: 'Ngừng hoạt động',
  APPROVE: 'Phê duyệt',
  REJECT: 'Từ chối',
  EXPORT: 'Xuất dữ liệu',
  RESTORE: 'Khôi phục',
};

export function permissionLabel(permission: Permission): string {
  const words = permission.split('_');
  const translated = words.map(
    (word) => permissionVerbLabels[word] ?? word.toLocaleLowerCase('vi'),
  );
  return translated.join(' ');
}

export function permissionGroup(permission: Permission): string {
  return permissionGroupLabels[permission.split('_')[0]] ?? 'Khác';
}

export function formatDateTime(value?: string): string {
  return value
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(value),
      )
    : '—';
}

export function formatBytes(value?: number): string {
  if (value == null) return '—';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
