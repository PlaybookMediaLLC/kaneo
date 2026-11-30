import { useTranslation } from "react-i18next";
import { useConfirmMyConversationResolution } from "../../../hooks/support/use-confirm-my-conversation-resolution";
import { usePortalRuntime } from "../../../portal/runtime";
import { Button } from "../../../ui/upstream";
export interface ConfirmResolutionProps {
  workspaceId: string;
  conversationId: string;
}
export function ConfirmResolution({
  workspaceId,
  conversationId,
}: ConfirmResolutionProps) {
  const { t } = useTranslation("quills");
  const portal = usePortalRuntime();
  const confirm = useConfirmMyConversationResolution(portal.viewer);
  return (
    <div className="my-3 flex flex-col gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span>{t("conversation.solutionOfferedBanner")}</span>
        <Button
          type="button"
          size="sm"
          loading={confirm.isPending}
          disabled={confirm.isPending}
          onClick={() =>
            confirm.mutate({
              param: { workspace: workspaceId, conversationId },
            })
          }
        >
          {t("conversation.confirmSolved")}
        </Button>
      </div>
      {confirm.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {t("core.problem.failed")}
        </p>
      ) : null}
    </div>
  );
}
