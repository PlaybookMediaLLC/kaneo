import { useTranslation } from "react-i18next";
import type { GetVerifiedReleaseResponse } from "../../../api/team/get-verified-release";

export interface LinkedWorkGridProps {
  detail: GetVerifiedReleaseResponse;
}

export function LinkedWorkGrid({ detail }: LinkedWorkGridProps) {
  const { t } = useTranslation("quills");
  const { posts, tickets, tasks } = detail;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="space-y-1.5">
        <h3 className="font-medium text-xs text-muted-foreground">
          {t("team-releases.detail.postsHeading", { count: posts.length })}
        </h3>
        <ul className="space-y-1 text-xs">
          {posts.map((post) => (
            <li key={post.id} className="truncate text-foreground">
              {post.title}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-1.5">
        <h3 className="font-medium text-xs text-muted-foreground">
          {t("team-releases.detail.ticketsHeading", { count: tickets.length })}
        </h3>
        <ul className="space-y-1 text-xs">
          {tickets.map((ticket) => (
            <li key={ticket.id} className="truncate text-foreground">
              {t("team-releases.detail.ticketItem", {
                number: ticket.number,
                title: ticket.title,
              })}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-1.5">
        <h3 className="font-medium text-xs text-muted-foreground">
          {t("team-releases.detail.tasksHeading", { count: tasks.length })}
        </h3>
        <ul className="space-y-1 text-xs">
          {tasks.map((task) => (
            <li key={task.taskId} className="truncate text-foreground">
              {task.key
                ? t("team-releases.detail.taskItem", {
                    key: task.key,
                    title: task.title,
                  })
                : task.title}
            </li>
          ))}
        </ul>
        {detail.hiddenTaskCount > 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("team-releases.detail.hiddenTasks", {
              count: detail.hiddenTaskCount,
            })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
