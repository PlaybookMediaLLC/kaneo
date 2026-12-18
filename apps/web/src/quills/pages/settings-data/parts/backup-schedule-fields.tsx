import { useId } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../../ui/form-select";
import { Field, FieldError, FieldLabel, Input } from "../../../ui/upstream";
import type { BackupScheduleInput } from "./backup-schedule-form";

const DESTINATION_FIELDS = [
  {
    name: "bucket" as const,
    labelKey: "settings-connections.data.portable.bucketLabel",
    className: "flex-1",
  },
  {
    name: "region" as const,
    labelKey: "settings-connections.data.portable.regionLabel",
    className: "w-28",
  },
  {
    name: "prefix" as const,
    labelKey: "settings-connections.data.portable.prefixLabel",
    className: "w-32",
  },
] as const;

const CREDENTIAL_FIELDS = [
  {
    name: "accessKeyId" as const,
    labelKey: "settings-connections.data.portable.accessKeyLabel",
    type: "text" as const,
  },
  {
    name: "secretAccessKey" as const,
    labelKey: "settings-connections.data.portable.secretKeyLabel",
    type: "password" as const,
  },
] as const;

export interface BackupScheduleFieldsProps {
  form: UseFormReturn<BackupScheduleInput>;
  locked: boolean;
}

/** Input fields and per-field validation errors for S3/R2 backup scheduling. */
export function BackupScheduleFields({
  form,
  locked,
}: BackupScheduleFieldsProps) {
  const { t } = useTranslation("quills");
  const endpointId = useId();
  const { errors } = form.formState;
  const cadenceOptions = [
    {
      value: "daily" as const,
      label: t("settings-connections.data.portable.cadenceDaily"),
    },
    {
      value: "weekly" as const,
      label: t("settings-connections.data.portable.cadenceWeekly"),
    },
    {
      value: "monthly" as const,
      label: t("settings-connections.data.portable.cadenceMonthly"),
    },
  ];

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <FormSelect
          control={form.control}
          name="cadence"
          label={t("settings-connections.data.portable.cadenceLabel")}
          options={cadenceOptions}
          disabled={locked}
        />
        <Field className="flex-1">
          <FieldLabel htmlFor={endpointId} className="sr-only">
            {t("settings-connections.data.portable.endpointLabel")}
          </FieldLabel>
          <Input
            id={endpointId}
            placeholder={t(
              "settings-connections.data.portable.endpointPlaceholder",
            )}
            aria-invalid={Boolean(errors.endpoint)}
            disabled={locked}
            {...form.register("endpoint")}
          />
          {errors.endpoint?.message ? (
            <FieldError match role="alert">
              {errors.endpoint.message}
            </FieldError>
          ) : null}
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        {DESTINATION_FIELDS.map((f) => (
          <Field key={f.name} className={f.className}>
            <Input
              aria-label={t(f.labelKey)}
              placeholder={t(f.labelKey)}
              aria-invalid={Boolean(errors[f.name])}
              disabled={locked}
              {...form.register(f.name)}
            />
            {errors[f.name]?.message ? (
              <FieldError match role="alert">
                {errors[f.name]?.message}
              </FieldError>
            ) : null}
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {CREDENTIAL_FIELDS.map((f) => (
          <Field key={f.name} className="flex-1">
            <Input
              type={f.type}
              aria-label={t(f.labelKey)}
              placeholder={t(f.labelKey)}
              aria-invalid={Boolean(errors[f.name])}
              disabled={locked}
              {...form.register(f.name)}
            />
            {errors[f.name]?.message ? (
              <FieldError match role="alert">
                {errors[f.name]?.message}
              </FieldError>
            ) : null}
          </Field>
        ))}
      </div>
    </div>
  );
}
