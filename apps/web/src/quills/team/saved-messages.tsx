import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkMinus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListFlaggedMessages } from "../hooks/team/use-list-flagged-messages";
import { useRemoveMessageFlag } from "../hooks/team/use-remove-message-flag";
import { IconButton } from "../ui/inbox/icon-button";
import { Button } from "../ui/upstream";
import { useTeamRuntime } from "./runtime";
import { teamHref } from "./team-href";

export function SavedMessages({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [open, setOpen] = useState(false);
  const saved = useListFlaggedMessages(
    {
      param: {
        workspaceId: open && team.permissions.read ? team.workspaceId : "",
      },
      query: { limit: "100" },
    },
    team.viewer,
  );
  const unsave = useRemoveMessageFlag(team.viewer);
  if (!team.permissions.read) return null;
  return (
    <section className="min-h-0 shrink-0 space-y-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full justify-start"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Bookmark aria-hidden="true" />
        {t("team-conversations.threadActions.saved")}
      </Button>
      {open && (
        <div className="max-h-48 overflow-y-auto px-2 text-sm">
          {saved.isPending && (
            <p role="status">{t("team-conversations.threadActions.loading")}</p>
          )}
          {(saved.isError || unsave.isError) && (
            <p role="alert">{t("team-conversations.problem.failed")}</p>
          )}
          {saved.isError && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void saved.refetch()}
            >
              {t("team-conversations.threadActions.retry")}
            </Button>
          )}
          {saved.data?.items.length === 0 && (
            <p>{t("team-conversations.threadActions.empty")}</p>
          )}
          {saved.data?.items.map((item) => (
            <div
              key={item.messageId}
              className="flex min-w-0 items-center gap-1 py-1"
            >
              <Link
                to={teamHref(
                  team.workspaceId,
                  `/conversations/${item.conversationId}`,
                )}
                hash={item.messageId}
                onClick={onNavigate}
                className="line-clamp-2 min-w-0 flex-1 break-words hover:underline"
              >
                {item.preview ||
                  t("team-conversations.threadActions.attachment")}
              </Link>
              {team.permissions.update && (
                <IconButton
                  disabled={unsave.isPending}
                  label={t("team-conversations.threadActions.unsave")}
                  onClick={() =>
                    unsave.mutate({
                      param: {
                        workspaceId: team.workspaceId,
                        messageId: item.messageId,
                      },
                    })
                  }
                >
                  <BookmarkMinus aria-hidden="true" />
                </IconButton>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
