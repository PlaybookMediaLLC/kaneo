import { useTranslation } from "react-i18next";

import { Checkbox, Input, Textarea } from "./upstream";
import { SettingSelect } from "./setting-select";

type IntakeFieldShape = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
};

export interface IntakeFieldProps {
  field: IntakeFieldShape;
  raw: string | boolean | undefined;
  change?: (key: string, value: string | boolean) => void;
}
export function IntakeField({ field, raw, change }: IntakeFieldProps) {
  const { t } = useTranslation("quills");

  const value = typeof raw === "string" ? raw : "";
  const label = field.required
    ? t("ticketForms.requiredLabel", { label: field.label })
    : field.label;
  const props = {
    "aria-label": label,
    disabled: !change,
    required: field.required,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      change?.(field.key, e.target.value),
  };
  const input = () => {
    switch (field.type) {
      case "checkbox":
        return (
          <Checkbox
            aria-label={label}
            disabled={!change}
            checked={raw === true}
            onCheckedChange={(v) => change?.(field.key, Boolean(v))}
          />
        );
      case "select":
        return (
          <SettingSelect
            label={label}
            value={value || null}
            disabled={!change}
            placeholder={t("ticketForms.pick")}
            options={[...new Set(field.options)].map((value) => ({
              value,
              label: value,
            }))}
            onValueChange={async (next) => change?.(field.key, next)}
          />
        );
      case "long_text":
        return <Textarea {...props} maxLength={4000} />;
      default:
        return (
          <Input
            {...props}
            type={
              field.type === "number" || field.type === "date"
                ? field.type
                : "text"
            }
            maxLength={4000}
          />
        );
    }
  };
  return (
    <div key={field.key} className="grid gap-1 text-sm">
      <span>{label}</span>
      {input()}
    </div>
  );
}
