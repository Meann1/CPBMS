export const formatCurrency = (value?: number) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value ?? 0);

export const formatDate = (value?: string) =>
  value ? new Intl.DateTimeFormat('vi-VN').format(new Date(value)) : '—';

export const roleLabel = (role: string) =>
  ({
    CITIZEN: 'Công dân',
    RECEPTION_OFFICER: 'Cán bộ tiếp nhận',
    APPRAISAL_OFFICER: 'Cán bộ thẩm định',
    HEAD_OF_DIVISION: 'Trưởng phòng',
    COMMUNE_LEADER: 'Lãnh đạo xã',
    RECORDS_CLERK: 'Văn thư – lưu trữ',
    MANAGEMENT_OFFICER: 'Cán bộ quản lý',
    SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
  })[role] ?? role;

export const categoryLabel = (value: string) =>
  ({ NCC: 'Người có công', BTXH: 'Bảo trợ xã hội', OTHER: 'Nhóm khác' })[value] ?? value;

export const sponsorTypeLabel = (value: string) =>
  ({ INDIVIDUAL: 'Cá nhân', ORGANIZATION: 'Tổ chức', GOVERNMENT: 'Cơ quan nhà nước' })[value] ??
  value;
