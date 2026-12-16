import { CheckCircle2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import type { Feedback } from "./feedback-columns";
export function ReadyToAnnounce({
  feedback,
  open,
}: {
  feedback: Feedback;
  open: () => void;
}) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions } = useTeamRuntime();
  return (
    <section className="desk-panel">
      <div className="desk-heading">
        <h2>{t("team.desk.announce")}</h2>
        {feedback.completeCount > 0 && (
          <button type="button" className="desk-link" onClick={open}>
            {t(permissions.create ? "team.desk.draft" : "team.desk.changes")}
          </button>
        )}
      </div>
      <p className="desk-meta px-4 pb-3">
        {feedback.completeCount
          ? t("team.desk.ready", { count: feedback.completeCount })
          : t("team.desk.noChanges")}
      </p>
      {feedback.announce.slice(0, 3).map((item) => (
        <Link
          className="desk-row"
          key={item.id}
          to={teamHref(workspaceId, "/posts/" + item.id)}
        >
          <CheckCircle2
            className="size-4 shrink-0 text-[var(--desk-positive)]"
            aria-hidden
          />
          <span dir="auto" className="min-w-0 flex-1 truncate">
            {item.title}
          </span>
          <span className="desk-meta">{item.boardName}</span>
        </Link>
      ))}
    </section>
  );
}
