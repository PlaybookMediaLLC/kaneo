import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { portalHref } from "../../../core/portal-href";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import type { Overview } from "../use-overview";
export function BoardList({ boards }: { boards: Overview["boards"] }) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  return (
    <section className="desk-panel">
      <h2>{t("team.home.boards")}</h2>
      <TeamStateView
        rows={2}
        loading={boards.isLoading}
        problem={boards.error}
        onRetry={() => void boards.refetch()}
      >
        {boards.data?.items.map((board) => (
          <Link
            key={board.id}
            className="desk-row justify-between"
            to={portalHref(workspaceId, "boards/" + board.id)}
          >
            <span className="truncate">{board.name}</span>
            <span className="desk-meta shrink-0">
              {t("team.home.posts", { count: board.postCount ?? 0 })}
            </span>
          </Link>
        ))}
        {!boards.data?.items.length && (
          <p className="desk-empty">{t("team.desk.noBoards")}</p>
        )}
      </TeamStateView>
    </section>
  );
}
