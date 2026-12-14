import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Button } from "../../../ui/upstream";
import { initialGuidanceRuleDraft } from "../guardrails-helpers";
import type {
  GuidanceRuleFormValues,
  GuidanceRuleItem,
} from "../guardrails.type";
import { GuidanceRuleFields } from "./guidance-rule-fields";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  agent: z.enum(["agent", "copilot"]),
  appliesWhen: z.string().max(500),
  instruction: z.string().trim().min(1).max(1000),
  enabled: z.boolean(),
});

export interface GuidanceRuleFormProps {
  rule: GuidanceRuleItem | null;
  onCancel: () => void;
  onSubmit: (values: GuidanceRuleFormValues) => Promise<PortalProblem | void>;
}

export function GuidanceRuleForm({
  rule,
  onCancel,
  onSubmit,
}: GuidanceRuleFormProps) {
  const { t } = useTranslation("quills");

  return (
    <PortalForm
      schema={schema}
      defaultValues={initialGuidanceRuleDraft(rule)}
      submitKey="ai-studio.common.save"
      className="max-w-none gap-4 py-0 *:not-last:px-6 *:last:justify-end *:last:rounded-b-2xl *:last:border-t *:last:bg-muted/72 *:last:px-6 *:last:py-4"
      footer={(form) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={form.formState.isSubmitting}
          onClick={onCancel}
        >
          {t("ai-studio.common.cancel")}
        </Button>
      )}
      onSubmit={(draft) => {
        const condition = draft.appliesWhen.trim();
        return onSubmit({
          name: draft.name.trim(),
          agent: draft.agent,
          appliesWhen: condition.length > 0 ? condition : null,
          instruction: draft.instruction.trim(),
          enabled: draft.enabled,
        });
      }}
    >
      {(form) => <GuidanceRuleFields form={form} />}
    </PortalForm>
  );
}
