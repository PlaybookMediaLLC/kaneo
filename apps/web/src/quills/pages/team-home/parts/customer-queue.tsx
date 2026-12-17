import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";
import { PersonAvatar } from "../../../ui/person-avatar";
import { relativeTime } from "../relative-time";

export interface CustomerQueueProps {
  support: FetchAdminOverviewResponse["support"];
  now: number;
}

export function CustomerQueue({ support, now }: CustomerQueueProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  return (
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-2 border-b pb-2.5 [&>h2]:text-base [&>h2]:font-semibold">
        <h2 className="text-base font-semibold">
          {t("team.desk.conversations")}
        </h2>
        <Link
          className="text-sm font-medium text-muted-foreground hover:text-foreground"
          to={teamHref(workspaceId, "/conversations/queue")}
        >
          {t("team.desk.viewAll", { count: support.waitingCount })}
        </Link>
      </div>
      {support.waiting.slice(0, 3).map((item) => (
        <Link
          key={item.id}
          className="desk-row flex min-h-11 min-w-0 items-center gap-3 border-b border-border/60 py-2.5 text-sm last:border-0 hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors motion-safe:duration-100"
          to={teamHref(workspaceId, "/conversations/" + item.id)}
          search={{ view: "queue" }}
        >
          <PersonAvatar
            className="desk-avatar size-6"
            name={item.customer || item.title}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium" dir="auto">
              {item.customer || item.title}
            </p>
            <p className="text-xs text-muted-foreground truncate" dir="auto">
              {item.preview && item.preview !== item.customer
                ? item.preview
                : item.title}
            </p>
          </div>
          <div className="text-xs text-muted-foreground max-w-[35%] text-end tabular-nums">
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
        <p className="py-4 text-sm text-muted-foreground">
          {t("team.desk.noWait")}
        </p>
      )}
    </section>
  );
}
