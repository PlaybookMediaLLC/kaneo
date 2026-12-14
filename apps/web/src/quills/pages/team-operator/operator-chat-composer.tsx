import { Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../core/types";
import { PortalForm } from "../../ui/portal-form";
import { Textarea } from "../../ui/upstream";

const schema = z.object({
  content: z.string().trim().min(1).max(4000),
});

type FormValues = z.infer<typeof schema>;

export interface OperatorChatComposerProps {
  disabled: boolean;
  onSubmit: (content: string) => Promise<PortalProblem | void>;
}

export function OperatorChatComposer({
  disabled,
  onSubmit,
}: OperatorChatComposerProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="border-t border-border p-3">
      <PortalForm<FormValues>
        schema={schema}
        defaultValues={{ content: "" }}
        submitKey="operator.chat.send"
        submitIcon={<Send className="size-3.5" aria-hidden="true" />}
        resetOnSuccess
        className="max-w-none gap-2 py-0"
        onSubmit={(values) => onSubmit(values.content)}
      >
        {(form) => (
          <Textarea
            aria-label={t("operator.chat.composerLabel")}
            placeholder={t("operator.chat.composerPlaceholder")}
            rows={2}
            maxLength={4000}
            disabled={disabled || form.formState.isSubmitting}
            className="min-h-16 flex-1 resize-none"
            {...form.register("content")}
          />
        )}
      </PortalForm>
    </div>
  );
}
