import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Label,
} from "../../../ui/upstream";
import type { ConnectorFormValues } from "../connector.type";

export interface BearerTokenFieldProps {
  id: string;
  isEditing: boolean;
  hasSecret: boolean;
  error?: string;
  values: ConnectorFormValues;
  onChange: (next: ConnectorFormValues) => void;
}

export function BearerTokenField({
  id,
  isEditing,
  hasSecret,
  error,
  values,
  onChange,
}: BearerTokenFieldProps) {
  const { t } = useTranslation("quills");
  if (values.authMode !== "bearer") return null;
  return (
    <div className="space-y-2">
      <Field>
        <FieldLabel htmlFor={`${id}-token`}>
          {t("ai-studio.connectors.bearerToken")}
        </FieldLabel>
        <Input
          id={`${id}-token`}
          type="password"
          autoComplete="new-password"
          required={!isEditing}
          aria-invalid={Boolean(error)}
          placeholder={t("ai-studio.connectors.bearerTokenPlaceholder")}
          value={values.bearerToken}
          onChange={(e) => onChange({ ...values, bearerToken: e.target.value })}
        />
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        {isEditing && hasSecret ? (
          <FieldDescription>
            {t("ai-studio.connectors.bearerTokenStored")}
          </FieldDescription>
        ) : null}
      </Field>
      {isEditing && hasSecret ? (
        <div className="flex items-center gap-2 text-xs">
          <Checkbox
            id={`${id}-clear-token`}
            checked={values.clearBearerToken}
            onCheckedChange={(checked) =>
              onChange({ ...values, clearBearerToken: checked === true })
            }
          />
          <Label htmlFor={`${id}-clear-token`} className="text-xs font-normal">
            {t("ai-studio.connectors.clearBearerToken")}
          </Label>
        </div>
      ) : null}
    </div>
  );
}
