import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Field,
  FieldDescription,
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

export interface ConnectorFormValues {
  name: string;
  url: string;
  authMode: "none" | "bearer" | "oauth";
  bearerToken: string;
  clearBearerToken: boolean;
  enabled: boolean;
  assignments: { agent: boolean; copilot: boolean };
}

export interface ConnectorFormFieldsProps {
  id: string;
  isEditing: boolean;
  hasSecret: boolean;
  values: ConnectorFormValues;
  onChange: (next: ConnectorFormValues) => void;
}

function BearerTokenField({
  id,
  isEditing,
  hasSecret,
  values,
  onChange,
}: ConnectorFormFieldsProps) {
  const { t } = useTranslation("quills");
  if (values.authMode !== "bearer") return null;
  return (
    <Field>
      <FieldLabel htmlFor={`${id}-token`}>
        {t("ai-studio.connectors.bearerToken")}
      </FieldLabel>
      <Input
        id={`${id}-token`}
        type="password"
        autoComplete="new-password"
        required={!isEditing}
        placeholder={t("ai-studio.connectors.bearerTokenPlaceholder")}
        value={values.bearerToken}
        onChange={(e) => onChange({ ...values, bearerToken: e.target.value })}
      />
      {isEditing && hasSecret ? (
        <>
          <FieldDescription>
            {t("ai-studio.connectors.bearerTokenStored")}
          </FieldDescription>
          <div className="mt-1 flex items-center gap-2 text-xs">
            <Checkbox
              id={`${id}-clear-token`}
              checked={values.clearBearerToken}
              onCheckedChange={(checked) =>
                onChange({ ...values, clearBearerToken: checked === true })
              }
            />
            <Label
              htmlFor={`${id}-clear-token`}
              className="text-xs font-normal"
            >
              {t("ai-studio.connectors.clearBearerToken")}
            </Label>
          </div>
        </>
      ) : null}
    </Field>
  );
}

function ConnectorAssignmentsBlock({
  id,
  values,
  onChange,
}: {
  id: string;
  values: ConnectorFormValues;
  onChange: (next: ConnectorFormValues) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">
        {t("ai-studio.connectors.assignments")}
      </p>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-agent`} className="flex flex-col">
          <span>{t("ai-studio.common.agent")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.connectors.assignAgentHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-agent`}
          checked={values.assignments.agent}
          onCheckedChange={(agent) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, agent },
            })
          }
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-copilot`} className="flex flex-col">
          <span>{t("ai-studio.common.copilot")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.connectors.assignCopilotHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-copilot`}
          checked={values.assignments.copilot}
          onCheckedChange={(copilot) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, copilot },
            })
          }
        />
      </div>
    </div>
  );
}

export function ConnectorFormFields(props: ConnectorFormFieldsProps) {
  const { id, isEditing, values, onChange } = props;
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
          placeholder={t("ai-studio.connectors.namePlaceholder")}
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-url`}>
          {t("ai-studio.connectors.url")}
        </FieldLabel>
        <Input
          id={`${id}-url`}
          type="url"
          required
          placeholder={t("ai-studio.connectors.urlPlaceholder")}
          value={values.url}
          onChange={(e) => onChange({ ...values, url: e.target.value })}
        />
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
          <SelectTrigger>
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
      <BearerTokenField {...props} />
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
