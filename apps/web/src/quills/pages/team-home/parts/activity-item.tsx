import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { PersonAvatar } from "../../../ui/person-avatar";
import { relativeTime } from "../relative-time";
export interface ActivityItemProps {
  name: string | null;
  title: string;
  body: string | null;
  subject?: string | null;
  time: string;
  path: string | null;
  now: number;
}
export function ActivityItem({
  name,
  title,
  body,
  subject,
  time,
  path,
  now,
}: ActivityItemProps) {
  const { workspaceId } = useTeamRuntime();
  const { t, i18n } = useTranslation("quills");
  const content = (
    <>
      {name ? (
        <PersonAvatar
          name={name}
          className="size-6 shrink-0 bg-muted text-foreground"
        />
      ) : (
        <span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-full bg-muted"
        >
          <Bell className="size-3.5" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <span className="line-clamp-2 [overflow-wrap:anywhere]">
          {name && <bdi className="font-medium">{name} </bdi>}
          <span className={name ? "text-muted-foreground" : "font-medium"}>
            {title}
          </span>
        </span>
        {body && (
          <span
            dir="auto"
            className="line-clamp-3 rounded-lg bg-foreground/4 px-2.5 py-2 text-foreground/85 [overflow-wrap:anywhere] group-hover:bg-foreground/7 group-focus-visible:bg-foreground/7 motion-safe:transition-colors motion-safe:duration-100"
          >
            {body}
          </span>
        )}
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          {subject && (
            <span dir="auto" className="truncate group-hover:underline">
              {subject}
            </span>
          )}
          <time
            className="shrink-0"
            dateTime={time}
            title={new Date(time).toLocaleString(i18n.language)}
          >
            {name
              ? t("team.desk.waitingSince", {
                  date: new Date(time).toLocaleDateString(i18n.language, {
                    month: "short",
                    day: "numeric",
                  }),
                })
              : relativeTime(time, i18n.language, now)}
          </time>
        </span>
      </span>
    </>
  );
  return (
    <li className="min-w-0">
      {path ? (
        <Link
          className="group flex items-start gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          to={teamHref(workspaceId, path)}
        >
          {content}
        </Link>
      ) : (
        <div className="flex items-start gap-2.5">{content}</div>
      )}
    </li>
  );
}
