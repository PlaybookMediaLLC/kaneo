import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GuidanceRuleItem } from "../../../api/team/guidance-rules";
import {
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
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
  Textarea,
} from "../../../ui/upstream";

export interface GuidanceRuleFormValues {
  name: string;
  agent: "agent" | "copilot";
  appliesWhen: string | null;
  instruction: string;
  enabled: boolean;
}

export interface GuidanceRuleDialogProps {
  open: boolean;
  rule: GuidanceRuleItem | null;
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GuidanceRuleFormValues) => Promise<void>;
}

function initialValues(rule: GuidanceRuleItem | null): GuidanceRuleFormValues {
  if (!rule) {
    return {
      name: "",
      agent: "agent",
      appliesWhen: "",
      instruction: "",
      enabled: true,
    };
  }
  return {
    name: rule.name,
    agent: rule.agent,
    appliesWhen: rule.appliesWhen ?? "",
    instruction: rule.instruction,
    enabled: rule.enabled,
  };
}

function GuidanceRuleFields({
  id,
  values,
  onChange,
}: {
  id: string;
  values: GuidanceRuleFormValues;
  onChange: (next: GuidanceRuleFormValues) => void;
}) {
  const { t } = useTranslation("quills");
  const agentOptions = [
    { value: "agent", label: t("ai-studio.common.agent") },
    { value: "copilot", label: t("ai-studio.common.copilot") },
  ];

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>
          {t("ai-studio.guardrails.guidance.name")}
        </FieldLabel>
        <Input
          id={`${id}-name`}
          maxLength={80}
          required
          placeholder={t("ai-studio.guardrails.guidance.namePlaceholder")}
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel>{t("ai-studio.guardrails.guidance.agent")}</FieldLabel>
        <Select
          items={agentOptions}
          value={values.agent}
          onValueChange={(value) => {
            if (value === "agent" || value === "copilot") {
              onChange({ ...values, agent: value });
            }
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {agentOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-when`}>
          {t("ai-studio.guardrails.guidance.appliesWhen")}
        </FieldLabel>
        <Input
          id={`${id}-when`}
          maxLength={500}
          placeholder={t(
            "ai-studio.guardrails.guidance.appliesWhenPlaceholder",
          )}
          value={values.appliesWhen ?? ""}
          onChange={(e) => onChange({ ...values, appliesWhen: e.target.value })}
        />
        <FieldDescription>
          {t("ai-studio.guardrails.guidance.appliesWhenHelp")}
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-instruction`}>
          {t("ai-studio.guardrails.guidance.instruction")}
        </FieldLabel>
        <Textarea
          id={`${id}-instruction`}
          rows={4}
          maxLength={1000}
          required
          placeholder={t(
            "ai-studio.guardrails.guidance.instructionPlaceholder",
          )}
          value={values.instruction}
          onChange={(e) => onChange({ ...values, instruction: e.target.value })}
        />
      </Field>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
        <Label htmlFor={`${id}-enabled`}>{t("ai-studio.common.enabled")}</Label>
        <Switch
          id={`${id}-enabled`}
          checked={values.enabled}
          onCheckedChange={(enabled) => onChange({ ...values, enabled })}
        />
      </div>
    </>
  );
}

export function GuidanceRuleDialog({
  open,
  rule,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: GuidanceRuleDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [values, setValues] = useState<GuidanceRuleFormValues>(() =>
    initialValues(rule),
  );

  useEffect(() => {
    if (open) setValues(initialValues(rule));
  }, [open, rule]);

  const canSubmit =
    values.name.trim().length > 0 &&
    values.instruction.trim().length > 0 &&
    !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const condition = (values.appliesWhen ?? "").trim();
    void onSubmit({
      name: values.name.trim(),
      agent: values.agent,
      appliesWhen: condition.length > 0 ? condition : null,
      instruction: values.instruction.trim(),
      enabled: values.enabled,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {rule
              ? t("ai-studio.guardrails.guidance.editTitle")
              : t("ai-studio.guardrails.guidance.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <GuidanceRuleFields id={id} values={values} onChange={setValues} />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t("ai-studio.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {saving
                ? t("ai-studio.common.saving")
                : t("ai-studio.common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
