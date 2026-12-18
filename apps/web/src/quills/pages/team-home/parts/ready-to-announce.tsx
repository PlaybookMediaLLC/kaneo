import { CheckCircle2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { Button } from "../../../ui/upstream";
import type { Feedback } from "../feedback-columns";
export interface ReadyToAnnounceProps {
  feedback: Feedback;
  open: () => void;
}

export function ReadyToAnnounce({ feedback, open }: ReadyToAnnounceProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions } = useTeamRuntime();
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-2 border-b pb-2.5 [&>h2]:text-base [&>h2]:font-semibold">
        <h2 className="text-base font-semibold">{t("team.desk.announce")}</h2>
        {feedback.completeCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="text-muted-foreground hover:text-foreground"
            onClick={open}
          >
            {t(permissions.create ? "team.desk.draft" : "team.desk.changes")}
          </Button>
        )}
      </div>
      <p className="pt-2 text-xs text-muted-foreground">
        {feedback.completeCount
          ? t("team.desk.ready", { count: feedback.completeCount })
          : t("team.desk.noChanges")}
      </p>
      {feedback.announce.slice(0, 3).map((item) => (
        <Link
          className="desk-row flex min-h-11 min-w-0 items-center gap-3 border-b border-border/60 py-2.5 text-sm last:border-0 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          key={item.id}
          to={teamHref(workspaceId, "/posts/" + item.id)}
        >
          <CheckCircle2
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span dir="auto" className="min-w-0 flex-1 truncate">
            {item.title}
          </span>
          <span className="text-xs text-muted-foreground">
            {item.boardName}
          </span>
        </Link>
      ))}
    </section>
  );
}
