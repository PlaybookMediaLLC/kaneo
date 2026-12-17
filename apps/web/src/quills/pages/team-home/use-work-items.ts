import {
  Copy,
  Inbox,
  Lightbulb,
  Mail,
  Megaphone,
  MessagesSquare,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../api/team/fetch-admin-overview";
import type { GetTeamCountsResponse } from "../../api/team/get-team-counts";
import type { GetSetupStateResponse } from "../../api/team/get-setup-state";
import { useTeamRuntime } from "../../team/runtime";
import { relativeTime } from "./relative-time";

export interface SummaryProps {
  data?: FetchAdminOverviewResponse;
  counts?: GetTeamCountsResponse;
  setup?: GetSetupStateResponse;
  onAnnounce: () => void;
  now: number;
}

type WorkData = Pick<SummaryProps, "data" | "counts" | "setup" | "now">;
function useFeedbackMetrics({ setup, data, now, counts }: WorkData) {
  const { t, i18n } = useTranslation("quills");
  const { permissions } = useTeamRuntime();
  const modules = setup?.modules,
    feedback = data?.feedback;
  const age = (iso: string) => relativeTime(iso, i18n.language, now);
  return [
    {
      icon: Lightbulb,
      show: modules?.feedback !== false,
      value: feedback?.reviewCount,
      label: t("team.desk.review"),
      task: t("team.desk.decide", { count: feedback?.reviewCount }),
      hint: t("team.desk.week", { count: feedback?.reviewLast7d }),
      path: "/posts",
      search: feedback?.reviewStatusId
        ? { statusId: feedback.reviewStatusId }
        : undefined,
      action: t("team.desk.triage"),
    },
    {
      icon: Megaphone,
      show: modules?.feedback !== false && modules?.changelog !== false,
      value: feedback?.completeCount,
      label: t("team.desk.shipped"),
      task: t("team.desk.ready", { count: feedback?.completeCount }),
      hint: feedback?.oldestUnannouncedUpdate
        ? t("team.desk.oldestEdit", {
            time: age(feedback.oldestUnannouncedUpdate),
          })
        : t("team.desk.changelog"),
      path: "",
      action: permissions.create
        ? t("team.desk.draft")
        : t("team.desk.changes"),
    },
    {
      icon: Copy,
      show: modules?.feedback !== false,
      value: counts?.pendingDuplicates,
      label: t("team.desk.duplicates"),
      task: t("team.desk.overlap", { count: counts?.pendingDuplicates }),
      hint: t("team.desk.pairs"),
      path: "/duplicates",
      action: t("team.desk.matches"),
    },
  ];
}
export type WorkItem = {
  icon: typeof Inbox;
  show?: boolean;
  value?: number;
  label: string;
  path: string;
  hint?: string;
  action?: string;
  task?: string;
  search?: { statusId: string };
  hash?: string;
};
export function useWorkItems(props: WorkData): WorkItem[] {
  const { counts, setup, data, now } = props;
  const { permissions } = useTeamRuntime();
  const { t, i18n } = useTranslation("quills");
  const modules = setup?.modules;
  const waiting = data?.support.waitingCount ?? counts?.queueConversations;
  const since = data?.support.waiting[0]?.waitingSince;
  const age = (iso: string) => relativeTime(iso, i18n.language, now);
  return [
    {
      icon: MessagesSquare,
      show: modules?.supportInbox !== false,
      value: waiting,
      label: t("team.desk.waiting"),
      task: t("team.desk.reply", { count: waiting }),
      hint: since
        ? t("team.desk.oldest", { time: age(since) })
        : t("team.desk.awaiting"),
      path: "/conversations/queue",
      action: t("team.desk.queue"),
    },
    {
      icon: Inbox,
      show: modules?.supportInbox !== false,
      value: counts?.openConversations,
      label: t("team.desk.open"),
      hint: t("team.desk.mine", { count: counts?.myConversations }),
      path: "/conversations/open",
      action: t("team.desk.inboxView"),
    },
    ...useFeedbackMetrics(props),
    {
      icon: Sparkles,
      show: modules?.ai && modules.feedback,
      value: counts?.pendingSignals,
      label: t("team.desk.signals", { count: counts?.pendingSignals }),
      path: "/autopilot",
      action: t("team.desk.automation"),
    },
    {
      icon: Mail,
      show:
        modules?.supportInbox &&
        permissions.manageSettings &&
        !setup?.readiness.inboundEmailConnected,
      value: 1,
      label: t("team.desk.disconnected"),
      path: "/settings/conversations/email",
      hash: "inbound",
      action: t("team.desk.connect"),
    },
  ];
}
