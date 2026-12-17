import { ActivityItem } from "./activity-item";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { useListNotifications } from "../../../hooks/team/use-list-notifications";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { SectionHeader } from "../../../ui/upstream";

export interface ActivityProps {
  now: number;
  messages?: FetchAdminOverviewResponse["support"]["waiting"];
}

export function Activity({ now, messages }: ActivityProps) {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const list = useListNotifications(
    { param: { workspaceId }, query: { limit: "5" } },
    viewer,
  );
  const notifications = list.data?.notifications ?? [];
  const activity = notifications.length
    ? notifications.map((item) => ({
        id: item.id,
        name: null,
        title: item.title,
        body: item.body,
        subject: item.post?.title,
        time: item.createdAt,
        path: item.postId ? "/posts/" + item.postId : null,
      }))
    : (messages ?? [])
        .filter(
          (item): item is typeof item & { waitingSince: string } =>
            !!item.waitingSince,
        )
        .sort((a, b) => Date.parse(b.waitingSince) - Date.parse(a.waitingSince))
        .slice(0, 5)
        .map((item) => ({
          id: item.id,
          name: item.customer || t("team.desk.customer"),
          title: t("team.desk.received"),
          body: item.preview || item.title,
          subject:
            item.preview && item.preview !== item.title ? item.title : null,
          time: item.waitingSince,
          path: "/conversations/" + item.id,
        }));
  return (
    <section className="min-w-0">
      <SectionHeader title={t("team.desk.activity")} />
      <TeamStateView
        rows={2}
        loading={list.isLoading}
        problem={list.error}
        onRetry={() => void list.refetch()}
      >
        <ul className="mt-4 grid gap-4">
          {activity.map(({ id, ...item }) => (
            <ActivityItem key={id} {...item} now={now} />
          ))}
        </ul>
        {!activity.length && (
          <p className="text-sm text-muted-foreground">
            {t("team.desk.noActivity")}
          </p>
        )}
      </TeamStateView>
    </section>
  );
}
