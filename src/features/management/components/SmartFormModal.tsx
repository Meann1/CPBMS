import { App, DatePicker, Form, Input, InputNumber, Modal, Select } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

export type SmartField = {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'date';
  required?: boolean;
  min?: number;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
};

function buildSchema(fields: SmartField[]) {
  const shape: Record<string, z.ZodType> = {};
  fields.forEach((field) => {
    let validator: z.ZodType;
    if (field.type === 'number') {
      validator = z.preprocess(
        (value) => (value === '' || value == null ? undefined : Number(value)),
        z
          .number({ message: `${field.label} phải là số.` })
          .min(field.min ?? 0, `${field.label} không hợp lệ.`),
      );
    } else {
      validator = z.string();
      if (field.required)
        validator = (validator as z.ZodString).min(
          1,
          `Vui lòng nhập ${field.label.toLocaleLowerCase('vi')}.`,
        );
    }
    if (!field.required) validator = validator.optional();
    shape[field.name] = validator;
  });
  return z.object(shape);
}

export function SmartFormModal({
  open,
  title,
  fields,
  initialValues,
  loading,
  successMessage,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  title: string;
  fields: SmartField[];
  initialValues?: Record<string, unknown>;
  loading?: boolean;
  successMessage: string;
  onCancel: () => void;
  onSubmit: (values: Record<string, unknown>) => Promise<void>;
}) {
  const { message } = App.useApp();
  const schema = useMemo(() => buildSchema(fields), [fields]);
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Record<string, unknown>>({ defaultValues: initialValues ?? {} });

  useEffect(() => {
    if (open) reset(initialValues ?? {});
  }, [initialValues, open, reset]);

  const submit = handleSubmit(async (values) => {
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => {
        const name = String(issue.path[0] ?? 'form');
        setError(name, { message: issue.message });
      });
      return;
    }
    try {
      await onSubmit(parsed.data);
      message.success(successMessage);
      onCancel();
    } catch (error: any) {
      message.error(
        error?.response?.data?.message ?? 'Thao tác không thành công. Vui lòng thử lại sau.',
      );
    }
  });

  return (
    <Modal
      open={open}
      title={title}
      okText="Lưu"
      cancelText="Hủy"
      confirmLoading={loading}
      onCancel={onCancel}
      onOk={() => void submit()}
      destroyOnHidden
    >
      <form onSubmit={submit} noValidate>
        {fields.map((field) => (
          <Form.Item
            key={field.name}
            label={field.label}
            required={field.required}
            validateStatus={errors[field.name] ? 'error' : ''}
            help={errors[field.name]?.message as string | undefined}
          >
            <Controller
              name={field.name}
              control={control}
              render={({ field: controllerField }) => {
                if (field.type === 'textarea') {
                  return (
                    <Input.TextArea
                      {...controllerField}
                      value={String(controllerField.value ?? '')}
                      rows={3}
                      placeholder={field.placeholder}
                    />
                  );
                }
                if (field.type === 'number') {
                  return (
                    <InputNumber
                      style={{ width: '100%' }}
                      min={field.min ?? 0}
                      value={controllerField.value as number | undefined}
                      onChange={controllerField.onChange}
                      placeholder={field.placeholder}
                    />
                  );
                }
                if (field.type === 'select') {
                  return (
                    <Select
                      options={field.options}
                      value={controllerField.value as string | undefined}
                      onChange={controllerField.onChange}
                      placeholder={field.placeholder}
                    />
                  );
                }
                if (field.type === 'date') {
                  return (
                    <DatePicker
                      style={{ width: '100%' }}
                      format="DD/MM/YYYY"
                      value={controllerField.value ? dayjs(String(controllerField.value)) : null}
                      onChange={(value) =>
                        controllerField.onChange(value?.format('YYYY-MM-DD') ?? '')
                      }
                    />
                  );
                }
                return (
                  <Input
                    {...controllerField}
                    value={String(controllerField.value ?? '')}
                    placeholder={field.placeholder}
                  />
                );
              }}
            />
          </Form.Item>
        ))}
      </form>
    </Modal>
  );
}
