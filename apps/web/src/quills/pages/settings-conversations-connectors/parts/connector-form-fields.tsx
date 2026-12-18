import { useTranslation } from "react-i18next";
import {
  Field,
  FieldLabel,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "../../../ui/upstream";
import type { ConnectorFormValues } from "../connector.type";
import { BearerTokenField } from "./bearer-token-field";
import { ConnectorAssignmentsBlock } from "./connector-assignments-block";

export interface ConnectorFormFieldsProps {
  id: string;
  isEditing: boolean;
  hasSecret: boolean;
  errors?: {
    name?: string;
    url?: string;
    bearerToken?: string;
  };
  values: ConnectorFormValues;
  onChange: (next: ConnectorFormValues) => void;
}

export function ConnectorFormFields({
  id,
  isEditing,
  hasSecret,
  errors,
  values,
  onChange,
}: ConnectorFormFieldsProps) {
  const { t } = useTranslation("quills");
  const authOptions = [
    { value: "none", label: t("ai-studio.connectors.authModes.none") },
    { value: "bearer", label: t("ai-studio.connectors.authModes.bearer") },
    { value: "oauth", label: t("ai-studio.connectors.authModes.oauth") },
  ];

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>
          {t("ai-studio.connectors.name")}
        </FieldLabel>
        <Input
          id={`${id}-name`}
          maxLength={80}
          required
          aria-invalid={Boolean(errors?.name)}
          placeholder={t("ai-studio.connectors.namePlaceholder")}
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
        {errors?.name ? (
          <p role="alert" className="text-xs text-destructive">
            {errors.name}
          </p>
        ) : null}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-url`}>
          {t("ai-studio.connectors.url")}
        </FieldLabel>
        <Input
          id={`${id}-url`}
          type="url"
          required
          aria-invalid={Boolean(errors?.url)}
          placeholder={t("ai-studio.connectors.urlPlaceholder")}
          value={values.url}
          onChange={(e) => onChange({ ...values, url: e.target.value })}
        />
        {errors?.url ? (
          <p role="alert" className="text-xs text-destructive">
            {errors.url}
          </p>
        ) : null}
      </Field>
      <Field>
        <FieldLabel>{t("ai-studio.connectors.authMode")}</FieldLabel>
        <Select
          items={authOptions}
          value={values.authMode}
          onValueChange={(value) => {
            if (value === "none" || value === "bearer" || value === "oauth") {
              onChange({ ...values, authMode: value });
            }
          }}
        >
          <SelectTrigger aria-label={t("ai-studio.connectors.authMode")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {authOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <BearerTokenField
        id={id}
        isEditing={isEditing}
        hasSecret={hasSecret}
        error={errors?.bearerToken}
        values={values}
        onChange={onChange}
      />
      <ConnectorAssignmentsBlock id={id} values={values} onChange={onChange} />
      {isEditing ? (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
          <Label htmlFor={`${id}-enabled`}>
            {t("ai-studio.common.enabled")}
          </Label>
          <Switch
            id={`${id}-enabled`}
            checked={values.enabled}
            onCheckedChange={(enabled) => onChange({ ...values, enabled })}
          />
        </div>
      ) : null}
    </>
  );
}
