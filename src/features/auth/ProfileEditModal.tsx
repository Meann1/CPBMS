import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Col, Form, Input, Modal, Row } from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import type { UpdateUserProfileDto, UserProfileDto } from './types';

const phonePattern = /^(0[0-9]{9}|\+84[0-9]{9})$/;
const localDatePattern = /^\d{4}-\d{2}-\d{2}$/;

const isValidLocalDate = (value: string) => {
  const parsed = dayjs(value);
  return localDatePattern.test(value) && parsed.isValid() && parsed.format('YYYY-MM-DD') === value;
};

const profileFormSchema = z.object({
  name: z.string(),
  dob: z
    .string()
    .refine((value) => !value || isValidLocalDate(value), 'Ngày sinh không hợp lệ.')
    .refine(
      (value) => !value || !dayjs(value).isAfter(dayjs(), 'day'),
      'Ngày sinh không được ở tương lai.',
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => !value || phonePattern.test(value),
      'Số điện thoại phải gồm 10 số bắt đầu bằng 0 hoặc +84 và 9 số.',
    ),
  specificAddress: z.string(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type ProfileDirtyFields = Partial<Record<keyof ProfileFormValues, boolean>>;

const textValue = (value: string | null | undefined) => value?.trim() ?? '';

function toFormValues(profile: UserProfileDto): ProfileFormValues {
  return {
    name: textValue(profile.name),
    dob: textValue(profile.dob),
    phone: textValue(profile.phone),
    specificAddress: textValue(profile.specificAddress),
  };
}

function toUpdatePayload(
  values: ProfileFormValues,
  dirtyFields: ProfileDirtyFields,
): UpdateUserProfileDto {
  const payload: UpdateUserProfileDto = {};
  if (dirtyFields.name) payload.name = values.name.trim();
  if (dirtyFields.dob) payload.dob = values.dob.trim();
  if (dirtyFields.phone) payload.phone = values.phone.trim();
  if (dirtyFields.specificAddress) payload.specificAddress = values.specificAddress.trim();
  return payload;
}

export function ProfileEditModal({
  open,
  profile,
  loading,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  profile: UserProfileDto;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (payload: UpdateUserProfileDto) => void;
}) {
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { dirtyFields, errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: toFormValues(profile),
  });

  useEffect(() => {
    if (open) reset(toFormValues(profile));
  }, [open, profile, reset]);

  const submit = handleSubmit((values) => {
    if (dirtyFields.dob && !values.dob.trim()) {
      setError('dob', { message: 'Hiện chưa thể xóa ngày sinh. Vui lòng chọn ngày hợp lệ.' });
      return;
    }
    if (dirtyFields.phone && !values.phone.trim()) {
      setError('phone', {
        message: 'Hiện chưa thể xóa số điện thoại. Vui lòng nhập số hợp lệ.',
      });
      return;
    }

    const payload = toUpdatePayload(values, dirtyFields);
    if (Object.keys(payload).length > 0) onSubmit(payload);
  });
  const cancel = () => {
    if (loading) return;
    reset(toFormValues(profile));
    onCancel();
  };

  const field = (
    name: keyof ProfileFormValues,
    label: string,
    options: { type?: string; autoComplete?: string } = {},
  ) => {
    const inputId = `profile-${name}`;
    const errorId = `${inputId}-error`;
    return (
      <Controller
        name={name}
        control={control}
        render={({ field: controllerField }) => (
          <Form.Item
            label={label}
            htmlFor={inputId}
            validateStatus={errors[name] ? 'error' : ''}
            help={
              errors[name] ? (
                <span id={errorId} role="alert">
                  {errors[name]?.message}
                </span>
              ) : undefined
            }
          >
            <Input
              {...controllerField}
              id={inputId}
              type={options.type}
              aria-label={label}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? errorId : undefined}
              autoComplete={options.autoComplete}
              disabled={loading}
            />
          </Form.Item>
        )}
      />
    );
  };

  return (
    <Modal
      open={open}
      title="Cập nhật hồ sơ cá nhân"
      okText="Lưu thay đổi"
      cancelText="Hủy"
      confirmLoading={loading}
      onOk={() => void submit()}
      onCancel={cancel}
      closable={!loading}
      mask={{ closable: !loading }}
      keyboard={!loading}
      cancelButtonProps={{ disabled: loading }}
      okButtonProps={{ disabled: loading || !isDirty }}
      width={780}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        title="Một số thông tin chỉ có thể xem ở phiên bản hiện tại."
        description="Bạn có thể cập nhật họ tên, ngày sinh, số điện thoại và địa chỉ chi tiết. Vui lòng liên hệ quản trị viên nếu cần thay đổi thông tin tài khoản, định danh hoặc đơn vị hành chính."
        style={{ marginBottom: 20 }}
      />
      <form onSubmit={submit} noValidate>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            {field('name', 'Họ và tên', { autoComplete: 'name' })}
          </Col>
          <Col xs={24} md={12}>
            {field('dob', 'Ngày sinh', { type: 'date', autoComplete: 'bday' })}
          </Col>
          <Col xs={24} md={12}>
            {field('phone', 'Số điện thoại', { autoComplete: 'tel' })}
          </Col>
          <Col xs={24} md={12}>
            {field('specificAddress', 'Địa chỉ chi tiết', {
              autoComplete: 'street-address',
            })}
          </Col>
        </Row>
      </form>
    </Modal>
  );
}
