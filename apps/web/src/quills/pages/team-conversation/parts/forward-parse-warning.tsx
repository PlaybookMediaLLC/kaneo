import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { useSetConversationRequester } from "../../../hooks/team/use-set-conversation-requester";
import { useTeamRuntime } from "../../../team/runtime";
import { PortalForm } from "../../../ui/portal-form";
import { Input } from "../../../ui/upstream";

const schema = z.object({
  email: z.string().trim().pipe(z.email()),
  name: z.string().trim(),
});
export interface ForwardParseWarningProps {
  workspaceId: string;
  conversationId: string;
}
export function ForwardParseWarning({
  workspaceId,
  conversationId,
}: ForwardParseWarningProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const update = useSetConversationRequester(team.viewer);
  return (
    <section
      role="alert"
      className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs"
    >
      <div className="flex items-start gap-2 text-warning-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>{t("inbox.forwardParseWarning")}</p>
      </div>
      {team.permissions.update ? (
        <PortalForm
          schema={schema}
          defaultValues={{ email: "", name: "" }}
          submitKey="inbox.setRequester"
          onSubmit={async ({ email, name }) => {
            try {
              await update.mutateAsync({
                param: { workspaceId, conversationId },
                json: { email, ...(name ? { name } : {}) },
              });
            } catch (problem) {
              return problem as PortalProblem;
            }
          }}
        >
          {(form) => (
            <>
              <Input
                type="email"
                required
                aria-label={t("inbox.requesterEmailPlaceholder")}
                placeholder={t("inbox.requesterEmailPlaceholder")}
                aria-invalid={Boolean(form.formState.errors.email)}
                aria-describedby={
                  form.formState.errors.email
                    ? "requester-email-error"
                    : undefined
                }
                {...form.register("email")}
              />
              {form.formState.errors.email?.message ? (
                <p id="requester-email-error" role="alert">
                  {String(form.formState.errors.email.message)}
                </p>
              ) : null}
              <Input
                aria-label={t("inbox.requesterNamePlaceholder")}
                placeholder={t("inbox.requesterNamePlaceholder")}
                {...form.register("name")}
              />
            </>
          )}
        </PortalForm>
      ) : null}
    </section>
  );
}
