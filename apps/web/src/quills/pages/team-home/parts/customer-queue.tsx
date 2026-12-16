import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";
import { PersonAvatar } from "../../../ui/person-avatar";
import { relativeTime } from "../relative-time";

export function CustomerQueue({
  support,
  now,
}: {
  support: FetchAdminOverviewResponse["support"];
  now: number;
}) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  return (
    <section className="desk-panel">
      <div className="desk-heading">
        <h2>{t("team.desk.conversations")}</h2>
        <Link
          className="desk-link"
          to={teamHref(workspaceId, "/conversations/queue")}
        >
          {t("team.desk.viewAll", { count: support.waitingCount })}
        </Link>
      </div>
      {support.waiting.slice(0, 3).map((item) => (
        <Link
          key={item.id}
          className="desk-row"
          to={teamHref(workspaceId, "/conversations/" + item.id)}
          search={{ view: "queue" }}
        >
          <PersonAvatar
            className="desk-avatar size-8"
            name={item.customer || item.title}
            colored
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" dir="auto">
              {item.customer || item.title}
            </p>
            <p className="desk-meta truncate" dir="auto">
              {item.preview && item.preview !== item.customer
                ? item.preview
                : item.title}
            </p>
          </div>
          <div className="desk-meta max-w-[35%] text-end tabular-nums">
            {item.waitingSince && (
              <time
                title={new Date(item.waitingSince).toLocaleString(
                  i18n.language,
                )}
                dateTime={item.waitingSince}
              >
                {relativeTime(item.waitingSince, i18n.language, now)}
              </time>
            )}
            <p className="truncate">
              {item.mine
                ? t("team.desk.you")
                : item.assigneeName || t("team.desk.unassigned")}
            </p>
          </div>
        </Link>
      ))}
      {!support.waiting.length && (
        <p className="desk-empty">{t("team.desk.noWait")}</p>
      )}
    </section>
  );
}
