import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Col, Form, Input, Modal, Row, Select, Spin } from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { authApi } from './api';
import type { AdministrativeUnitDto, UpdateUserProfileDto, UserProfileDto } from './types';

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
  provinceCode: z.string(),
  wardCode: z.string(),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type ProfileDirtyFields = Partial<Record<keyof ProfileFormValues, boolean>>;

const textValue = (value: string | null | undefined) => value?.trim() ?? '';

function includeCurrentUnit(
  units: AdministrativeUnitDto[],
  currentCode: string | null | undefined,
  currentName: string | null | undefined,
): AdministrativeUnitDto[] {
  const code = textValue(currentCode);
  if (!code || units.some((unit) => unit.code === code)) return units;
  return [{ code, name: textValue(currentName) || code }, ...units];
}

function toFormValues(profile: UserProfileDto): ProfileFormValues {
  return {
    name: textValue(profile.name),
    dob: textValue(profile.dob),
    phone: textValue(profile.phone),
    specificAddress: textValue(profile.specificAddress),
    provinceCode: textValue(profile.provinceCode),
    wardCode: textValue(profile.wardCode),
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
    clearErrors,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { dirtyFields, errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: toFormValues(profile),
  });
  const selectedProvinceCode = useWatch({ control, name: 'provinceCode' });
  const provincesQuery = useQuery({
    queryKey: ['administrative', 'provinces'],
    queryFn: authApi.getProvinces,
    enabled: open,
    staleTime: 6 * 60 * 60 * 1000,
  });
  const wardsQuery = useQuery({
    queryKey: ['administrative', 'wards', selectedProvinceCode],
    queryFn: () => authApi.getWards(selectedProvinceCode),
    enabled: open && Boolean(selectedProvinceCode),
    staleTime: 6 * 60 * 60 * 1000,
  });
  const provinces = includeCurrentUnit(
    provincesQuery.data ?? [],
    profile.provinceCode,
    profile.provinceName,
  );
  const wards = includeCurrentUnit(
    wardsQuery.data ?? [],
    selectedProvinceCode === textValue(profile.provinceCode) ? profile.wardCode : null,
    selectedProvinceCode === textValue(profile.provinceCode) ? profile.wardName : null,
  );
  const locationDirty = Boolean(dirtyFields.provinceCode || dirtyFields.wardCode);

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
    if (locationDirty) {
      const province = provinces.find((unit) => unit.code === values.provinceCode);
      if (!province) {
        setError('provinceCode', { message: 'Vui lòng chọn tỉnh/thành phố hợp lệ.' });
        return;
      }
      const ward = wards.find((unit) => unit.code === values.wardCode);
      if (!ward) {
        setError('wardCode', { message: 'Vui lòng chọn phường/xã hợp lệ.' });
        return;
      }
      Object.assign(payload, {
        provinceCode: province.code,
        provinceName: province.name,
        wardCode: ward.code,
        wardName: ward.name,
      });
    }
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
      okButtonProps={{
        disabled:
          loading ||
          !isDirty ||
          (locationDirty &&
            (provincesQuery.isFetching ||
              wardsQuery.isFetching ||
              provincesQuery.isError ||
              wardsQuery.isError)),
      }}
      width={780}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        title="Một số thông tin chỉ có thể xem ở phiên bản hiện tại."
        description="Bạn có thể cập nhật họ tên, ngày sinh, số điện thoại và địa chỉ. Vui lòng liên hệ quản trị viên nếu cần thay đổi thông tin tài khoản hoặc định danh."
        style={{ marginBottom: 20 }}
      />
      {provincesQuery.isError ? (
        <Alert
          type="error"
          showIcon
          title="Không thể tải danh sách tỉnh/thành phố."
          action={
            <Button size="small" onClick={() => void provincesQuery.refetch()}>
              Thử lại
            </Button>
          }
          style={{ marginBottom: 20 }}
        />
      ) : null}
      {selectedProvinceCode && wardsQuery.isError ? (
        <Alert
          type="error"
          showIcon
          title="Không thể tải danh sách phường/xã."
          action={
            <Button size="small" onClick={() => void wardsQuery.refetch()}>
              Thử lại
            </Button>
          }
          style={{ marginBottom: 20 }}
        />
      ) : null}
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
          <Col xs={24} md={12}>
            <Controller
              name="provinceCode"
              control={control}
              render={({ field: controllerField }) => (
                <Form.Item
                  label="Tỉnh/Thành phố"
                  htmlFor="profile-provinceCode"
                  validateStatus={errors.provinceCode ? 'error' : ''}
                  help={
                    errors.provinceCode ? (
                      <span id="profile-provinceCode-error" role="alert">
                        {errors.provinceCode.message}
                      </span>
                    ) : undefined
                  }
                >
                  <Select
                    {...controllerField}
                    id="profile-provinceCode"
                    value={controllerField.value || undefined}
                    aria-label="Tỉnh/Thành phố"
                    aria-invalid={Boolean(errors.provinceCode)}
                    aria-describedby={
                      errors.provinceCode ? 'profile-provinceCode-error' : undefined
                    }
                    placeholder="Chọn tỉnh/thành phố"
                    showSearch
                    optionFilterProp="label"
                    loading={provincesQuery.isFetching}
                    disabled={loading || provincesQuery.isLoading || provincesQuery.isError}
                    notFoundContent={
                      provincesQuery.isFetching ? <Spin size="small" /> : 'Không có dữ liệu'
                    }
                    options={provinces.map((unit) => ({
                      value: unit.code,
                      label: unit.name,
                    }))}
                    onChange={(value) => {
                      controllerField.onChange(value);
                      const restoredWardCode =
                        value === textValue(profile.provinceCode)
                          ? textValue(profile.wardCode)
                          : '';
                      setValue('wardCode', restoredWardCode, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                      clearErrors(['provinceCode', 'wardCode']);
                    }}
                  />
                </Form.Item>
              )}
            />
          </Col>
          <Col xs={24} md={12}>
            <Controller
              name="wardCode"
              control={control}
              render={({ field: controllerField }) => (
                <Form.Item
                  label="Phường/Xã"
                  htmlFor="profile-wardCode"
                  validateStatus={errors.wardCode ? 'error' : ''}
                  help={
                    errors.wardCode ? (
                      <span id="profile-wardCode-error" role="alert">
                        {errors.wardCode.message}
                      </span>
                    ) : undefined
                  }
                >
                  <Select
                    {...controllerField}
                    id="profile-wardCode"
                    value={controllerField.value || undefined}
                    aria-label="Phường/Xã"
                    aria-invalid={Boolean(errors.wardCode)}
                    aria-describedby={errors.wardCode ? 'profile-wardCode-error' : undefined}
                    placeholder="Chọn phường/xã"
                    showSearch
                    optionFilterProp="label"
                    loading={wardsQuery.isFetching}
                    disabled={
                      loading || !selectedProvinceCode || wardsQuery.isLoading || wardsQuery.isError
                    }
                    notFoundContent={
                      wardsQuery.isFetching ? <Spin size="small" /> : 'Không có dữ liệu'
                    }
                    options={wards.map((unit) => ({
                      value: unit.code,
                      label: unit.name,
                    }))}
                    onChange={(value) => {
                      controllerField.onChange(value);
                      clearErrors('wardCode');
                    }}
                  />
                </Form.Item>
              )}
            />
          </Col>
        </Row>
      </form>
    </Modal>
  );
}
