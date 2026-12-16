import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useListNotifications } from "../../../hooks/team/use-list-notifications";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { TeamStateView } from "../../../team/team-state-view";
import { relativeTime } from "../relative-time";

export function Activity({ now }: { now: number }) {
  const { t, i18n } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const list = useListNotifications(
    { param: { workspaceId }, query: { limit: "5" } },
    viewer,
  );
  return (
    <section className="desk-panel">
      <h2>{t("team.desk.activity")}</h2>
      <TeamStateView
        rows={2}
        loading={list.isLoading}
        problem={list.error}
        onRetry={() => void list.refetch()}
      >
        {list.data?.notifications.map((item) => {
          const content = (
            <>
              <span className="line-clamp-2 min-w-0 flex-1">{item.title}</span>
              <time
                className="desk-meta"
                dateTime={item.createdAt}
                title={new Date(item.createdAt).toLocaleString(i18n.language)}
              >
                {relativeTime(item.createdAt, i18n.language, now)}
              </time>
            </>
          );
          return item.postId ? (
            <Link
              key={item.id}
              className="desk-row"
              to={teamHref(workspaceId, "/posts/" + item.postId)}
            >
              {content}
            </Link>
          ) : (
            <div className="desk-row" key={item.id}>
              {content}
            </div>
          );
        })}
        {!list.data?.notifications.length && (
          <p className="desk-empty">{t("team.desk.noActivity")}</p>
        )}
      </TeamStateView>
    </section>
  );
}
