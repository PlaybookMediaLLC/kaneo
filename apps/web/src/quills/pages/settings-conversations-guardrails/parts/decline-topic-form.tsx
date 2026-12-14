import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Button } from "../../../ui/upstream";
import {
  hasShortDeclineExamples,
  initialDeclineTopicDraft,
  parseDeclineExamples,
} from "../guardrails-helpers";
import type {
  DeclineTopicFormValues,
  DeclineTopicItem,
} from "../guardrails.type";
import { DeclineTopicFields } from "./decline-topic-fields";

const createSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_-]+$/),
  label: z.string().trim().min(2).max(120),
  policy: z.enum(["quote_only", "always_handoff"]),
  examplesText: z.string().refine((value) => !hasShortDeclineExamples(value)),
  enabled: z.boolean(),
});

const editSchema = createSchema.extend({
  slug: z.string(),
});

export interface DeclineTopicFormProps {
  topic: DeclineTopicItem | null;
  onCancel: () => void;
  onSubmit: (values: DeclineTopicFormValues) => Promise<PortalProblem | void>;
}

export function DeclineTopicForm({
  topic,
  onCancel,
  onSubmit,
}: DeclineTopicFormProps) {
  const { t } = useTranslation("quills");
  const isEditing = Boolean(topic);

  return (
    <PortalForm
      schema={isEditing ? editSchema : createSchema}
      defaultValues={initialDeclineTopicDraft(topic)}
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
      onSubmit={(draft) =>
        onSubmit({
          slug: draft.slug.trim(),
          label: draft.label.trim(),
          policy: draft.policy,
          examples: parseDeclineExamples(draft.examplesText),
          enabled: draft.enabled,
        })
      }
    >
      {(form) => <DeclineTopicFields form={form} isEditing={isEditing} />}
    </PortalForm>
  );
}
