import axios from 'axios';

export const citizenMessages = {
  noData: 'Không có dữ liệu.',
  invalidInput: 'Thông tin nhập vào không hợp lệ.',
  required: 'Vui lòng nhập đầy đủ thông tin bắt buộc.',
  saved: 'Lưu thông tin thành công.',
  submitted: 'Nộp hồ sơ thành công. Mã hồ sơ của bạn đã được tạo.',
  draftSaved: 'Lưu bản nháp thành công.',
  duplicateApplication: 'Đã tồn tại hồ sơ đang xử lý cho chính sách này.',
  missingDocuments: 'Vui lòng bổ sung đầy đủ giấy tờ bắt buộc.',
  invalidFile: 'Tệp tải lên không đúng định dạng hoặc vượt quá dung lượng cho phép.',
  supplemented: 'Bổ sung hồ sơ thành công.',
  supplementExpired: 'Thời hạn bổ sung hồ sơ đã hết.',
  unavailable: 'Thao tác không thành công. Vui lòng thử lại sau.',
} as const;

export const applicationStatusLabels: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã nộp',
  PENDING_INTAKE_REVIEW: 'Chờ tiếp nhận',
  INTAKE_DRAFT: 'Đang tiếp nhận',
  INTAKE_COMPLETE: 'Đã tiếp nhận',
  WAITING_FOR_ADDITIONAL_DOCUMENTS: 'Chờ bổ sung',
  SUPPLEMENT_REQUIRED: 'Cần bổ sung',
  UNDER_REVIEW: 'Đang xử lý',
  PENDING_REVIEW: 'Chờ thẩm định',
  PENDING_APPRAISAL: 'Chờ thẩm định',
  PENDING_HEAD_REVIEW: 'Chờ duyệt cấp phòng',
  PENDING_FINAL_APPROVAL: 'Chờ phê duyệt cuối',
  FINAL_APPROVED: 'Đã phê duyệt',
  APPROVED: 'Đã phê duyệt',
  SIGNED: 'Đã ký số',
  DECISION_ISSUED: 'Đã ban hành quyết định',
  RESULT_PUBLISHED: 'Đã công bố kết quả',
  ARCHIVED: 'Đã lưu trữ',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

export const applicationStatusColors: Record<string, string> = {
  DRAFT: 'default',
  SUBMITTED: 'blue',
  PENDING_INTAKE_REVIEW: 'cyan',
  INTAKE_DRAFT: 'cyan',
  INTAKE_COMPLETE: 'geekblue',
  WAITING_FOR_ADDITIONAL_DOCUMENTS: 'gold',
  SUPPLEMENT_REQUIRED: 'gold',
  UNDER_REVIEW: 'processing',
  PENDING_REVIEW: 'processing',
  PENDING_APPRAISAL: 'processing',
  PENDING_HEAD_REVIEW: 'purple',
  PENDING_FINAL_APPROVAL: 'magenta',
  FINAL_APPROVED: 'green',
  APPROVED: 'green',
  SIGNED: 'green',
  DECISION_ISSUED: 'success',
  RESULT_PUBLISHED: 'success',
  ARCHIVED: 'default',
  REJECTED: 'error',
  CANCELLED: 'error',
};

export const workflowStageLabels: Record<string, string> = {
  DRAFT: 'Soạn hồ sơ',
  INTAKE: 'Tiếp nhận và số hóa',
  APPRAISAL: 'Thẩm định',
  HEAD_REVIEW: 'Trưởng phòng rà soát',
  FINAL_APPROVAL: 'Phê duyệt cuối',
  SIGNING: 'Ký số quyết định',
  RECORDS_ISSUANCE: 'Ban hành quyết định',
  RESULT_PUBLICATION: 'Công bố kết quả',
  ARCHIVED: 'Lưu trữ',
  REJECTED: 'Đã từ chối',
  CANCELLED: 'Đã hủy',
  RETURNED_FOR_REREVIEW: 'Rà soát lại',
  PENDING_INTAKE_REVIEW: 'Tiếp nhận và số hóa',
  PENDING_APPRAISAL: 'Thẩm định',
  PENDING_REVIEW: 'Thẩm định',
  PENDING_HEAD_REVIEW: 'Trưởng phòng rà soát',
  PENDING_FINAL_APPROVAL: 'Phê duyệt cuối',
  FINAL_APPROVED: 'Ký số quyết định',
  SIGNED_AWAITING_ISSUANCE: 'Ban hành quyết định',
  DECISION_ISSUED_AWAITING_PUBLICATION: 'Công bố kết quả',
  RESULT_PUBLISHED: 'Lưu trữ',
};

export function formatDateTime(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long' }).format(date);
}

export function formatCurrency(value?: number) {
  if (value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);
}

function getResponseMessage(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  for (const key of ['message', 'error', 'detail', 'title']) {
    if (typeof record[key] === 'string' && record[key]) return record[key] as string;
  }
  const errors = record.errors;
  if (Array.isArray(errors)) {
    const first = errors.find((item) => typeof item === 'string');
    if (typeof first === 'string') return first;
  }
  if (errors && typeof errors === 'object') {
    const first = Object.values(errors as Record<string, unknown>)
      .flat()
      .find(Boolean);
    if (typeof first === 'string') return first;
  }
  return undefined;
}

export function getCitizenApiError(error: unknown, fallback = citizenMessages.unavailable) {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Không thể kết nối dịch vụ. Vui lòng kiểm tra kết nối và thử lại.';
    }
    return getResponseMessage(error.response.data) ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export function isSupplementStatus(status: string) {
  return status === 'WAITING_FOR_ADDITIONAL_DOCUMENTS' || status === 'SUPPLEMENT_REQUIRED';
}

export const allowedUploadTypes = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export const maxUploadBytes = 10 * 1024 * 1024;

export function isAllowedUpload(file: { type: string; size: number }) {
  return (
    allowedUploadTypes.includes(file.type as (typeof allowedUploadTypes)[number]) &&
    file.size <= maxUploadBytes
  );
}
