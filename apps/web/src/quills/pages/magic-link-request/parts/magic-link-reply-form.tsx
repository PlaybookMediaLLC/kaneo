import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Field, FieldLabel, Textarea } from "../../../ui/upstream";

const schema = z.object({ content: z.string().trim().min(1).max(10000) });

export interface MagicLinkReplyFormProps {
  onSubmit: (content: string) => Promise<PortalProblem | void>;
}

export function MagicLinkReplyForm({ onSubmit }: MagicLinkReplyFormProps) {
  const { t } = useTranslation("quills");
  return (
    <PortalForm
      schema={schema}
      defaultValues={{ content: "" }}
      submitKey="core.magicLink.sendReply"
      resetOnSuccess
      onSubmit={({ content }) => onSubmit(content)}
    >
      {(form) => {
        return (
          <>
            <Field invalid={Boolean(form.formState.errors.content)}>
              <FieldLabel htmlFor="conversation-reply">
                {t("core.magicLink.replyPlaceholder")}
              </FieldLabel>
              <Textarea
                id="conversation-reply"
                placeholder={t("core.magicLink.replyPlaceholder")}
                aria-invalid={Boolean(form.formState.errors.content)}
                {...form.register("content")}
              />
              {form.formState.errors.content?.message ? (
                <p role="alert">
                  {String(form.formState.errors.content.message)}
                </p>
              ) : null}
            </Field>
          </>
        );
      }}
    </PortalForm>
  );
}
