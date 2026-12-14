import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { SkillItem } from "../../../api/team/skills";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type { SelectableToolOption } from "../use-available-tools";
import { SkillFormFields } from "./skill-form-fields";

export interface SkillFormValues {
  name: string;
  whenToUse: string;
  instructions: string;
  assignments: { agent: boolean; copilot: boolean };
  allowedTools: string[];
  enabled: boolean;
}

export interface SkillDialogProps {
  open: boolean;
  skill: SkillItem | null;
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: SkillFormValues) => Promise<void>;
}

function initialValues(skill: SkillItem | null): SkillFormValues {
  if (!skill) {
    return {
      name: "",
      whenToUse: "",
      instructions: "",
      assignments: { agent: false, copilot: true },
      allowedTools: [],
      enabled: true,
    };
  }
  return {
    name: skill.name,
    whenToUse: skill.whenToUse,
    instructions: skill.instructions,
    assignments: { ...skill.assignments },
    allowedTools: [...skill.allowedTools],
    enabled: skill.enabled,
  };
}

export function SkillDialog({
  open,
  skill,
  builtinTools,
  connectorTools,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: SkillDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [values, setValues] = useState<SkillFormValues>(() =>
    initialValues(skill),
  );

  useEffect(() => {
    if (open) setValues(initialValues(skill));
  }, [open, skill]);

  const canSubmit =
    values.name.trim().length > 0 &&
    values.whenToUse.trim().length > 0 &&
    values.instructions.trim().length > 0 &&
    !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onSubmit({
      ...values,
      name: values.name.trim(),
      whenToUse: values.whenToUse.trim(),
      instructions: values.instructions.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {skill
              ? t("ai-studio.skills.editTitle")
              : t("ai-studio.skills.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("ai-studio.skills.formDescription")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <SkillFormFields
              id={id}
              values={values}
              builtinTools={builtinTools}
              connectorTools={connectorTools}
              onChange={setValues}
            />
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
