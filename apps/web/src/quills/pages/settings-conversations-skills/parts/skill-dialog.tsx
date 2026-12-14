import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type {
  SelectableToolOption,
  SkillFormValues,
  SkillItem,
} from "../skill.type";
import { SkillFormFields } from "./skill-form-fields";

const skillFormSchema = z.object({
  name: z.string().trim().min(1).max(80),
  whenToUse: z.string().trim().min(1).max(240),
  instructions: z.string().trim().min(1).max(8000),
  assignments: z.object({
    agent: z.boolean(),
    copilot: z.boolean(),
  }),
  allowedTools: z.array(z.string()),
  enabled: z.boolean(),
});

export interface SkillDialogProps {
  open: boolean;
  skill: SkillItem | null;
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: SkillFormValues) => Promise<PortalProblem | void>;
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
  onOpenChange,
  onSubmit,
}: SkillDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();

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
        <DialogPanel>
          {open ? (
            <PortalForm<SkillFormValues>
              key={skill?.id ?? "new"}
              schema={skillFormSchema}
              defaultValues={initialValues(skill)}
              submitKey="ai-studio.common.save"
              className="max-w-none py-0"
              onSubmit={(values) =>
                onSubmit({
                  ...values,
                  name: values.name.trim(),
                  whenToUse: values.whenToUse.trim(),
                  instructions: values.instructions.trim(),
                })
              }
              footer={(form) => (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={form.formState.isSubmitting}
                  onClick={() => onOpenChange(false)}
                >
                  {t("ai-studio.common.cancel")}
                </Button>
              )}
            >
              {(form) => (
                <SkillFormFields
                  id={id}
                  values={form.watch()}
                  errors={{
                    name: form.formState.errors.name?.message,
                    whenToUse: form.formState.errors.whenToUse?.message,
                    instructions: form.formState.errors.instructions?.message,
                  }}
                  builtinTools={builtinTools}
                  connectorTools={connectorTools}
                  onChange={(next) => {
                    form.setValue("name", next.name, { shouldDirty: true });
                    form.setValue("whenToUse", next.whenToUse, {
                      shouldDirty: true,
                    });
                    form.setValue("instructions", next.instructions, {
                      shouldDirty: true,
                    });
                    form.setValue("assignments", next.assignments, {
                      shouldDirty: true,
                    });
                    form.setValue("allowedTools", next.allowedTools, {
                      shouldDirty: true,
                    });
                    form.setValue("enabled", next.enabled, {
                      shouldDirty: true,
                    });
                  }}
                />
              )}
            </PortalForm>
          ) : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
